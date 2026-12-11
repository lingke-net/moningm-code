import { injectModrinthClient, injectNotificationManager } from '@modrinth/ui'
import { useQueryClient } from '@tanstack/vue-query'
import { ref } from 'vue'

import { useAdminChinese } from '~/composables/admin-chinese'
import { sharedInstanceQueryKeys } from '~/composables/queries/shared-instance'
import { getRequestErrorMessage } from '~/helpers/shared-instance-moderation'

type InstanceRef = { id: string; name: string }
type UserRef = { id: string; username: string }

export function useSharedInstanceModeration(forceChinese = false) {
	const client = injectModrinthClient()
	const queryClient = useQueryClient()
	const { addNotification } = injectNotificationManager()
	const t = useAdminChinese()
	const pending = ref(false)
	const text = (id: string, chinese: string, english: string, values?: Record<string, unknown>) =>
		forceChinese ? t(id, chinese, values) : english

	async function run(
		errorTitle: string,
		request: () => Promise<unknown>,
		success: { title: string; text: string },
		invalidate: () => Promise<unknown>,
	): Promise<boolean> {
		if (pending.value) return false
		pending.value = true
		try {
			await request()
			await invalidate()
			addNotification({ type: 'success', ...success })
			return true
		} catch (error) {
			addNotification({
				type: 'error',
				title: errorTitle,
				text: getRequestErrorMessage(
					error,
					text(
						'shared-instances.service-error',
						'无法连接共享实例服务。',
						'The shared instances service could not be reached.',
					),
				),
			})
			return false
		} finally {
			pending.value = false
		}
	}

	function invalidateInstance(instanceId: string) {
		return Promise.all([
			queryClient.invalidateQueries({
				queryKey: sharedInstanceQueryKeys.moderationContext(instanceId),
			}),
			queryClient.invalidateQueries({ queryKey: sharedInstanceQueryKeys.allUserInstances }),
		])
	}

	function invalidateUser(userId: string) {
		return Promise.all([
			queryClient.invalidateQueries({ queryKey: sharedInstanceQueryKeys.blacklist(userId) }),
			queryClient.invalidateQueries({ queryKey: sharedInstanceQueryKeys.allModerationContexts }),
			queryClient.invalidateQueries({ queryKey: sharedInstanceQueryKeys.allUserInstances }),
		])
	}

	function invalidateVersion(instanceId: string, version: number) {
		return Promise.all([
			queryClient.invalidateQueries({
				queryKey: sharedInstanceQueryKeys.version(instanceId, version),
			}),
			queryClient.invalidateQueries({
				queryKey: sharedInstanceQueryKeys.versionContent(instanceId, version),
			}),
		])
	}

	function quarantine(instance: InstanceRef, reason: string | null, editing: boolean) {
		return run(
			editing
				? text(
						'shared-instances.quarantine-update-error',
						'更新隔离说明失败',
						'Failed to update quarantine',
					)
				: text(
						'shared-instances.quarantine-error',
						'隔离实例失败',
						'Failed to quarantine instance',
					),
			() =>
				client.sharedinstances.moderation_v1.quarantineInstance(instance.id, {
					...(reason ? { reason } : {}),
					notify: !!reason,
				}),
			editing
				? {
						title: text(
							'shared-instances.quarantine-updated',
							'隔离说明已更新',
							'Quarantine updated',
						),
						text: reason
							? text(
									'shared-instances.quarantine-message-updated',
									'已向 {name} 的所有者发送新的说明。',
									`The owner of ${instance.name} was sent the new message.`,
									{ name: instance.name },
								)
							: text(
									'shared-instances.quarantine-message-removed',
									'已移除 {name} 的隔离说明。',
									`The message for ${instance.name} was removed.`,
									{ name: instance.name },
								),
					}
				: {
						title: text(
							'shared-instances.instance-quarantined',
							'实例已隔离',
							'Instance quarantined',
						),
						text: reason
							? text(
									'shared-instances.instance-quarantined-notified',
									'{name} 已隔离，并已通知其所有者。',
									`${instance.name} was quarantined and its owner was notified.`,
									{ name: instance.name },
								)
							: text(
									'shared-instances.instance-quarantined-silent',
									'{name} 已隔离，未通知其所有者。',
									`${instance.name} was quarantined without notifying its owner.`,
									{ name: instance.name },
								),
					},
			() => invalidateInstance(instance.id),
		)
	}

	function liftQuarantine(instance: InstanceRef) {
		return run(
			text('shared-instances.lift-quarantine-error', '解除隔离失败', 'Failed to lift quarantine'),
			() => client.sharedinstances.moderation_v1.unquarantineInstance(instance.id),
			{
				title: text('shared-instances.quarantine-lifted', '已解除隔离', 'Quarantine lifted'),
				text: text(
					'shared-instances.quarantine-lifted-description',
					'{name} 已不再处于隔离状态。',
					`${instance.name} is no longer quarantined.`,
					{ name: instance.name },
				),
			},
			() => invalidateInstance(instance.id),
		)
	}

	function banUser(user: UserRef) {
		return run(
			text(
				'shared-instances.ban-error',
				'封禁用户的共享实例权限失败',
				'Failed to ban user from shared instances',
			),
			() => client.sharedinstances.moderation_v1.blacklistUsers({ user_ids: [user.id] }),
			{
				title: text(
					'shared-instances.user-banned',
					'用户的共享实例权限已封禁',
					'User banned from shared instances',
				),
				text: text(
					'shared-instances.user-banned-description',
					'{username} 已被封禁，其所有共享实例均已隔离。',
					`${user.username} was banned and all of their shared instances were quarantined.`,
					{ username: user.username },
				),
			},
			() => invalidateUser(user.id),
		)
	}

	function unbanUser(user: UserRef) {
		return run(
			text(
				'shared-instances.unban-error',
				'解除用户的共享实例封禁失败',
				'Failed to unban user from shared instances',
			),
			() => client.sharedinstances.moderation_v1.unblacklistUsers({ user_ids: [user.id] }),
			{
				title: text(
					'shared-instances.user-unbanned',
					'已解除用户的共享实例封禁',
					'User unbanned from shared instances',
				),
				text: text(
					'shared-instances.user-unbanned-description',
					'{username} 现在可以再次使用共享实例。',
					`${user.username} can use shared instances again.`,
					{ username: user.username },
				),
			},
			() => invalidateUser(user.id),
		)
	}

	function deleteFile(instance: InstanceRef, version: number, fileName: string, fileType: string) {
		return run(
			text('shared-instances.delete-file-error', '删除文件失败', 'Failed to delete file'),
			() =>
				client.sharedinstances.moderation_v1.deleteFile(instance.id, version, fileName, fileType),
			{
				title: text('shared-instances.file-deleted', '文件已删除', 'File deleted'),
				text: text(
					'shared-instances.file-deleted-description',
					'已从版本 {version} 中移除文件 {name}。',
					`${fileName} was removed from version ${version}.`,
					{ name: fileName, version },
				),
			},
			() => invalidateVersion(instance.id, version),
		)
	}

	function deleteFiles(
		instance: InstanceRef,
		version: number,
		files: { fileName: string; fileType: string }[],
	) {
		if (files.length === 1) {
			return deleteFile(instance, version, files[0].fileName, files[0].fileType)
		}

		return run(
			text('shared-instances.delete-files-error', '删除文件失败', 'Failed to delete files'),
			async () => {
				try {
					for (const { fileName, fileType } of files) {
						await client.sharedinstances.moderation_v1.deleteFile(
							instance.id,
							version,
							fileName,
							fileType,
						)
					}
				} catch (error) {
					await invalidateVersion(instance.id, version)
					throw error
				}
			},
			{
				title: text('shared-instances.files-deleted', '文件已删除', 'Files deleted'),
				text: text(
					'shared-instances.files-deleted-description',
					'已从版本 {version} 中移除 {count} 个文件。',
					`${files.length} files were removed from version ${version}.`,
					{ count: files.length, version },
				),
			},
			() => invalidateVersion(instance.id, version),
		)
	}

	return { pending, quarantine, liftQuarantine, banUser, unbanUser, deleteFile, deleteFiles }
}

export function useCopyText() {
	const { addNotification } = injectNotificationManager()

	return async (text: string, title: string) => {
		await navigator.clipboard.writeText(text)
		addNotification({ type: 'success', title, text })
	}
}

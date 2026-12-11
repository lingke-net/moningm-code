<script setup lang="ts">
import type { Archon } from '@modrinth/api-client'
import { PlusIcon, XIcon } from '@modrinth/assets'
import {
	Accordion,
	Button,
	injectModrinthClient,
	injectNotificationManager,
	Input,
	NewModal,
	ServerNotice,
	TagItem,
} from '@modrinth/ui'
import { ref } from 'vue'

import { useAdminChinese } from '~/composables/admin-chinese'

const { addNotification } = injectNotificationManager()
const client = injectModrinthClient()
const t = useAdminChinese()

type ServerNoticeType = Archon.Notices.v0.ListedNotice

const modal = ref<InstanceType<typeof NewModal>>()

const emit = defineEmits<{
	(e: 'close'): void
}>()

const notice = ref<ServerNoticeType>()

const assigned = ref<ServerNoticeType['assigned']>([])

const assignedServers = computed(() => assigned.value.filter((n) => n.kind === 'server') ?? [])
const assignedNodes = computed(() => assigned.value.filter((n) => n.kind === 'node') ?? [])

const inputField = ref('')

async function refresh() {
	const notices = await client.archon.notices_v0.list()
	assigned.value = notices.find((n) => n.id === notice.value?.id)?.assigned ?? []
}

async function assign(server: boolean = true) {
	const input = inputField.value.trim()

	if (input !== '' && notice.value) {
		await client.archon.notices_v0
			.assign(notice.value.id, server ? { server: input } : { node: input })
			.catch((err) => {
				addNotification({
					title: t('servers.notices.assign-error', '分配通知失败'),
					text: err,
					type: 'error',
				})
			})
	} else {
		addNotification({
			title: t('servers.notices.assign-error', '分配通知失败'),
			text: t('servers.notices.assignment-target-required', '请指定服务器或节点。'),
			type: 'error',
		})
	}
	await refresh()
}

async function unassignDetect() {
	const input = inputField.value.trim()

	const server = assignedServers.value.some((assigned) => assigned.id === input)
	const node = assignedNodes.value.some((assigned) => assigned.id === input)

	if (!server && !node) {
		addNotification({
			title: t('servers.notices.unassign-error', '取消分配通知失败'),
			text: t('servers.notices.assignment-target-not-found', '该编号不属于已分配的服务器或节点。'),
			type: 'error',
		})
		return
	}

	await unassign(input, server)
}

async function unassign(id: string, server: boolean = true) {
	if (notice.value) {
		await client.archon.notices_v0
			.unassign(notice.value.id, server ? { server: id } : { node: id })
			.catch((err) => {
				addNotification({
					title: t('servers.notices.unassign-error', '取消分配通知失败'),
					text: err,
					type: 'error',
				})
			})
	}
	await refresh()
}

function show(currentNotice: ServerNoticeType) {
	notice.value = currentNotice
	assigned.value = currentNotice?.assigned ?? []
	modal.value?.show()
}

function hide() {
	modal.value?.hide()
}

defineExpose({ show, hide })
</script>
<template>
	<NewModal ref="modal" :on-hide="() => emit('close')">
		<template #title>
			<span class="text-lg font-extrabold text-contrast">
				{{
					t('servers.notices.edit-assignments-title', '编辑通知 #{id} 的分配对象', {
						id: notice?.id ?? '',
					})
				}}
			</span>
		</template>
		<div class="flex flex-col gap-4">
			<ServerNotice
				v-if="notice"
				:level="notice.level"
				:message="notice.message"
				:dismissable="notice.dismissable"
				:title="notice.title ?? undefined"
				preview
			/>
			<div class="flex flex-col gap-2">
				<label for="server-assign-field" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('servers.notices.assigned-servers-title', '已分配的服务器')
					}}</span>
				</label>
				<Accordion
					v-if="assignedServers.length > 0"
					class="mb-2"
					open-by-default
					button-class="text-primary m-0 p-0 border-none bg-transparent active:scale-95"
				>
					<template #title>
						{{
							t('servers.notices.servers-count', '{count} 台服务器', {
								count: assignedServers.length,
							})
						}}
					</template>
					<div class="mt-2 flex flex-wrap gap-2">
						<TagItem
							v-for="server in assignedServers"
							:key="`server-${server.id}`"
							:action="() => unassign(server.id, true)"
						>
							<XIcon />
							{{ server.id }}
						</TagItem>
					</div>
				</Accordion>
				<span v-else class="mb-2">{{
					t('servers.notices.no-servers-assigned', '尚未分配服务器')
				}}</span>

				<div class="flex flex-col gap-2">
					<label for="server-assign-field" class="flex flex-col gap-1">
						<span class="text-lg font-semibold text-contrast">{{
							t('servers.notices.assigned-nodes-title', '已分配的节点')
						}}</span>
					</label>
					<Accordion
						v-if="assignedNodes.length > 0"
						class="mb-2"
						open-by-default
						button-class="text-primary m-0 p-0 border-none bg-transparent active:scale-95"
					>
						<template #title>
							{{
								t('servers.notices.nodes-count', '{count} 个节点', { count: assignedNodes.length })
							}}
						</template>
						<div class="mt-2 flex flex-wrap gap-2">
							<TagItem
								v-for="node in assignedNodes"
								:key="`node-${node.id}`"
								:action="
									() => {
										unassign(node.id, false)
									}
								"
							>
								<XIcon />
								{{ node.id }}
							</TagItem>
						</div>
					</Accordion>
					<span v-else class="mb-2">{{
						t('servers.notices.no-nodes-assigned', '尚未分配节点')
					}}</span>
				</div>
				<div class="flex w-[45rem] items-center gap-2">
					<Input
						id="server-assign-field"
						v-model="inputField"
						wrapper-class="w-full"
						autocomplete="off"
					/>
					<Button
						type="quiet"
						color="green"
						class="shrink-0 !text-green [&>svg]:!text-green"
						@click="() => assign(true)"
					>
						<PlusIcon />
						{{ t('servers.notices.add-server', '添加服务器') }}
					</Button>
					<Button
						type="quiet"
						color="blue"
						class="shrink-0 !text-blue [&>svg]:!text-blue"
						@click="() => assign(false)"
					>
						<PlusIcon />
						{{ t('servers.notices.add-node', '添加节点') }}
					</Button>
					<Button
						type="quiet"
						color="red"
						class="shrink-0 !text-red [&>svg]:!text-red"
						@click="() => unassignDetect()"
					>
						<XIcon />
						{{ t('servers.notices.remove-assignment', '移除') }}
					</Button>
				</div>
			</div>
		</div>
	</NewModal>
</template>

<template>
	<template v-if="canAccess">
		<ConfirmModal
			v-if="canWithdraw"
			:key="project.id"
			ref="withdrawModal"
			:title="formatMessage(messages.withdrawTitle)"
			:description="formatMessage(messages.withdrawDescription)"
			:proceed-label="formatMessage(messages.withdraw)"
			:proceed-icon="XCircleIcon"
			:markdown="false"
			@proceed="withdrawSubmission"
		/>
		<Admonition
			v-if="userFacingUiVisible && moderationAdmonition"
			:type="moderationAdmonition.type"
			class="mb-4"
			:header="formatMessage(moderationAdmonition.header)"
		>
			<template
				v-for="(section, index) in moderationAdmonition.body"
				:key="`moderation-admonition.${project.status}+${project.requested_status ?? 'none'}.body.${index}`"
			>
				<p
					v-if="section.type === 'paragraph' && section.message"
					class="preserve-lines mb-0 mt-2 leading-tight first:mt-0"
				>
					<IntlFormatted
						:message-id="section.message"
						:values="{
							requestedStatus: project.requested_status ?? 'none',
						}"
					>
						<template #rules-link="{ children }">
							<nuxt-link to="/legal/rules" class="text-link" target="_blank">
								<component :is="() => normalizeChildren(children)" />
							</nuxt-link>
						</template>
						<template #terms-link="{ children }">
							<nuxt-link to="/legal/terms" class="text-link" target="_blank">
								<component :is="() => normalizeChildren(children)" />
							</nuxt-link>
						</template>
						<template #visibility-settings-link="{ children }">
							<router-link :to="`${getProjectLink(project)}/settings#visibility`" class="text-link">
								<component :is="() => normalizeChildren(children)" />
							</router-link>
						</template>
						<template #emphasis="{ children }">
							<span class="font-semibold">
								<component :is="() => normalizeChildren(children)" />
							</span>
						</template>
					</IntlFormatted>
				</p>
				<ul
					v-else-if="section.type === 'bullets'"
					class="mb-0 mt-2 flex list-disc flex-col gap-1 pl-4 leading-normal first:mt-0"
				>
					<li
						v-for="(message, listIndex) in section.items"
						:key="`list-item-${index}-${listIndex}`"
					>
						<IntlFormatted :message-id="message">
							<template #rules-link="{ children }">
								<nuxt-link to="/legal/rules" class="text-link" target="_blank">
									<component :is="() => normalizeChildren(children)" />
								</nuxt-link>
							</template>
							<template #terms-link="{ children }">
								<nuxt-link to="/legal/terms" class="text-link" target="_blank">
									<component :is="() => normalizeChildren(children)" />
								</nuxt-link>
							</template>
						</IntlFormatted>
					</li>
				</ul>
			</template>
		</Admonition>
		<div v-if="visibleIssues.length && thread?.id" class="mb-6 flex flex-col gap-3">
			<ProjectIssueCard
				:issues="visibleIssues"
				:default-collapsed="visibleIssues.length > 4"
				show-project-area-link
			/>
		</div>
		<div class="card-shadow rounded-2xl border border-solid border-surface-4 bg-surface-3">
			<div class="flex flex-col p-4">
				<div class="flex items-center justify-between">
					<h2 id="messages" class="m-0 text-xl font-semibold text-contrast">
						{{ formatMessage(messages.threadSectionTitle) }}
					</h2>
					<div v-if="staff" class="flex items-center gap-2">
						<Toggle id="moderator-see-user-ui-toggle" v-model="moderatorSeeUserUi" small />
						<label for="moderator-see-user-ui-toggle"> Show member UI </label>
					</div>
				</div>
				<template v-if="userFacingUiVisible">
					<p class="m-0 mt-2 leading-tight">
						{{ formatMessage(messages.threadPrivateDescription) }}
					</p>
					<p class="mb-0 mt-3 leading-tight">
						<IntlFormatted :message-id="messages.threadHelpCenterNote1">
							<template #help-center-link="{ children }">
								<a class="text-link" href="https://support.modrinth.com" target="_blank">
									<component :is="() => normalizeChildren(children)" />
								</a>
							</template>
						</IntlFormatted>
					</p>
					<p class="mb-0 mt-2 leading-tight">
						<IntlFormatted :message-id="messages.threadHelpCenterNote2">
							<template #help-center-link="{ children }">
								<a class="text-link" href="https://support.modrinth.com" target="_blank">
									<component :is="() => normalizeChildren(children)" />
								</a>
							</template>
						</IntlFormatted>
					</p>
					<p
						v-if="projectApproved"
						class="mb-0 mt-3 flex items-center gap-2 font-semibold text-orange"
					>
						<IssuesIcon class="shrink-0" />
						{{ formatMessage(messages.threadApprovedWarning) }}
					</p>
				</template>
			</div>
			<ConversationThread
				v-if="prefixedThread"
				:thread="prefixedThread"
				:project-owner-id="projectOwner?.id"
				:project="project"
				:set-status="setStatus"
				:review-submission-disabled="reviewSubmissionDisabled"
				:current-member="currentMember ?? undefined"
				:auth="auth"
				class="overflow-clip rounded-b-2xl border-0 border-t border-solid border-surface-4 bg-surface-2"
				@update-thread="updateThread"
			>
				<template #actions="{ isLoading }">
					<Button
						v-if="canWithdraw"
						:disabled="isLoading || isWithdrawing"
						@click="withdrawModal?.show()"
					>
						<XCircleIcon aria-hidden="true" />
						{{ formatMessage(messages.withdraw) }}
					</Button>
				</template>
			</ConversationThread>
			<div
				v-else
				class="flex items-center justify-center gap-2 rounded-b-2xl border-0 border-t border-solid border-surface-4 bg-surface-2 py-12"
			>
				<template v-if="pending">
					<SpinnerIcon class="size-5 animate-spin" /> Loading messages
				</template>
				<template v-else>
					<p class="m-0 text-red">Failed to load messages</p>
				</template>
			</div>
		</div>
	</template>
</template>
<script setup lang="ts">
import { getApiErrorMessage, type Labrinth } from '@modrinth/api-client'
import { IssuesIcon, SpinnerIcon, XCircleIcon } from '@modrinth/assets'
import {
	Admonition,
	Button,
	commonMessages,
	ConfirmModal,
	defineMessage,
	defineMessages,
	injectModrinthClient,
	injectNotificationManager,
	injectProjectPageContext,
	IntlFormatted,
	type MessageDescriptor,
	normalizeChildren,
	Toggle,
	useVIntl,
} from '@modrinth/ui'
import { isStaff, TeamMemberPermission } from '@modrinth/utils'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import dayjs from 'dayjs'
import { computed, ref, watch } from 'vue'

import ProjectIssueCard from '~/components/ui/project-issue-card/index.vue'
import ConversationThread from '~/components/ui/thread/ConversationThread.vue'
import {
	canResubmitProjectForReview,
	canSubmitProjectForReview,
} from '~/composables/link-network-validation/submission'
import { getProjectLink, isApproved, isRejected, isUnderReview } from '~/helpers/projects.js'
import { isThreadIssueVerified, verifyThreadIssuesForApproval } from '~/helpers/thread-issues'

defineEmits(['on-download', 'delete-version'])

const { formatMessage } = useVIntl()
const flags = useFeatureFlags()

type ModerationAdmonitionSection =
	| {
			type: 'paragraph'
			message: MessageDescriptor | null
	  }
	| {
			type: 'bullets'
			items: MessageDescriptor[]
	  }

const messages = defineMessages({
	withdraw: {
		id: 'project.moderation.withdraw.button',
		defaultMessage: '撤回审核',
	},
	withdrawTitle: {
		id: 'project.moderation.withdraw.title',
		defaultMessage: '确定要撤回此项目的审核吗？',
	},
	withdrawDescription: {
		id: 'project.moderation.withdraw.description',
		defaultMessage:
			'如果你的项目尚未准备好，或你不再希望它接受审核，可以将其从审核队列中撤回。再次提交项目时，你将无法保留当前在审核队列中的位置。',
	},
	submissionWithdrawn: {
		id: 'project-moderation-nags.submission-withdrawn',
		defaultMessage: '你的提交已撤回。',
	},
	projectChanged: {
		id: 'project.moderation.project-changed',
		defaultMessage: '所选项目已变更，请重新检查。',
	},
	admonitionRejectedSpamNotice: {
		id: 'project.moderation.admonition.rejected.spam-notice',
		defaultMessage: '在未解决所有审核问题前反复提交项目，可能会导致账号被封禁。',
	},
	threadSectionTitle: {
		id: 'project.moderation.thread.title',
		defaultMessage: '审核消息',
	},
	threadPrivateDescription: {
		id: 'project.moderation.thread.private-description',
		defaultMessage: '这是与 Moningm 审核员的私密对话。他们可能会就此项目的问题与你联系。',
	},
	threadHelpCenterNote1: {
		id: 'project.moderation.thread.help-center-note.1',
		defaultMessage: '内容审核员无法为大多数问题提供支持，且发送到此对话的消息不会通知工作人员。',
	},
	threadHelpCenterNote2: {
		id: 'project.moderation.thread.help-center-note.2',
		defaultMessage:
			'如果你需要帮助或有其他疑问，请访问 <help-center-link>Modrinth 帮助中心</help-center-link>，并点击蓝色气泡联系客服。',
	},
	threadApprovedWarning: {
		id: 'project.moderation.thread.approved-warning',
		defaultMessage: '此对话不会被主动监控，但如有需要，可能会被查看以了解你的项目信息。',
	},
	approvedProjectVisibilityMessage: {
		id: 'project.moderation.admonition.approved.body.visibility-message',
		defaultMessage:
			'你可以在项目的 <visibility-settings-link>可见性设置</visibility-settings-link> 中更改项目的可见性。',
	},
})

const { addNotification } = injectNotificationManager()
const {
	projectV2: project,
	projectV3,
	projectValidation,
	projectValidationLoading,
	projectLinksNetworkValidationLoading,
	setProcessing,
	currentMember,
	invalidate,
	allMembers,
	organization,
	thread,
} = injectProjectPageContext()

const reviewSubmissionDisabled = computed(
	() =>
		!canSubmitProjectForReview(
			projectValidation.value,
			projectValidationLoading.value || projectLinksNetworkValidationLoading.value,
		) ||
		(isRejected(project.value) && !canResubmitProjectForReview(thread.value)),
)

const THREADS_RELEASE_DATE = '2023-08-05T12:00:00-07:00'

const projectOwner = computed(
	() =>
		allMembers.value.find((member) => member.is_owner)?.user ??
		organization.value?.members.find((member) => member.is_owner)?.user,
)

const prefixedThread = computed(() => {
	if (!thread.value) return thread.value
	const owner = projectOwner.value
	const ownerThread = {
		...thread.value,
		members: owner
			? [...thread.value.members.filter((member) => member.id !== owner.id), owner]
			: thread.value.members,
	}
	const projectDate = project.value?.queued ?? project.value?.approved ?? project.value?.published
	if (projectDate && dayjs(projectDate).isBefore(dayjs(THREADS_RELEASE_DATE))) {
		const newThread = { ...ownerThread, messages: [...ownerThread.messages] }
		newThread.messages.unshift({
			id: '69',
			author_id: null,
			body: {
				type: 'legacy_project_message',
			},
			created: THREADS_RELEASE_DATE,
			hide_identity: false,
		})
		return newThread
	}
	return ownerThread
})

const visibleIssues = computed(() =>
	(thread.value?.issues ?? []).filter((issue) => !isThreadIssueVerified(issue)),
)

const projectApproved = computed(() => isApproved(project.value))
const canAccess = computed(() => !!currentMember.value)
const staff = computed(() => isStaff(currentMember.value?.user))
const userFacingUiVisible = computed(
	() => !!currentMember.value && (!staff.value || moderatorSeeUserUi.value),
)

const approvedAdmonitionMessage = computed<MessageDescriptor | null>(() => {
	switch (project.value?.status) {
		case 'approved':
		case 'archived':
			return defineMessage({
				id: 'project.moderation.admonition.approved.body.public',
				defaultMessage: '你的项目已发布，可在 Modrinth 上被发现。',
			})
		case 'unlisted':
			return defineMessage({
				id: 'project.moderation.admonition.approved.body.unlisted',
				defaultMessage: '你的项目处于未列出状态，只能通过直接链接访问，无法在 Modrinth 上被发现。',
			})

		case 'private':
			return defineMessage({
				id: 'project.moderation.admonition.approved.body.private',
				defaultMessage: '你的项目是私密的，只有你和你邀请的人可以访问。',
			})
		default:
			return null
	}
})

const moderationAdmonition = computed<{
	type: InstanceType<typeof Admonition>['type']
	header: MessageDescriptor
	body: ModerationAdmonitionSection[]
} | null>(() => {
	const currentProject = project.value

	if (currentProject.status === 'draft') {
		return {
			type: 'info',
			header: defineMessage({
				id: 'project.moderation.admonition.draft.header',
				defaultMessage: '草稿项目',
			}),
			body: [
				{
					type: 'paragraph',
					message: defineMessage({
						id: 'project.moderation.admonition.draft.body',
						defaultMessage:
							'这是一个草稿项目，在提交审核并获得 Modrinth 审核团队批准之前，其他人无法看到。',
					}),
				},
				{
					type: 'paragraph',
					message: defineMessage({
						id: 'project.moderation.admonition.draft.submit-for-review',
						defaultMessage:
							'完成所有必要步骤并确认你的项目符合 Modrinth 的 <rules-link>内容规则</rules-link> 后，即可提交项目进行审核。',
					}),
				},
			],
		}
	}

	if (projectApproved.value && approvedAdmonitionMessage.value) {
		return {
			type: 'success',
			header: defineMessage({
				id: 'project.moderation.admonition.approved.header',
				defaultMessage: '项目已批准',
			}),
			body: [
				{
					type: 'paragraph',
					message: approvedAdmonitionMessage.value,
				},
				{
					type: 'paragraph',
					message: messages.approvedProjectVisibilityMessage,
				},
			],
		}
	}

	if (isUnderReview(currentProject)) {
		return {
			type: 'moderation',
			header: defineMessage({
				id: 'project.moderation.admonition.under-review.header',
				defaultMessage: '项目审核中',
			}),
			body: [
				{
					type: 'paragraph',
					message: defineMessage({
						id: 'project.moderation.admonition.under-review.body.1',
						defaultMessage: '你的项目正在排队等待 Modrinth 审核团队审核。',
					}),
				},
				{
					type: 'bullets',
					items: [
						defineMessage({
							id: 'project.moderation.admonition.under-review.body.2',
							defaultMessage:
								'你的项目将先经过扫描，然后由人工审核员审核，以确保其符合 Modrinth 的 <rules-link>内容规则</rules-link> 和 <terms-link>使用条款</terms-link>。',
						}),
						defineMessage({
							id: 'project.moderation.admonition.under-review.body.3',
							defaultMessage: '你仍可以修改项目，这不会影响你在队列中的位置。',
						}),
						// temp moved 24-48 hr below to keep old translation for future
						defineMessage({
							id: 'project.moderation.admonition.under-review.body.4.alt-week',
							defaultMessage:
								'我们的目标是在一周内完成审核，但部分项目可能会有所延迟。这并不代表你的提交存在问题。',
						}),
					],
				},
				{
					type: 'paragraph',
					message: defineMessage({
						id: 'project.moderation.admonition.under-review.body.5',
						defaultMessage:
							'<emphasis>感谢你的耐心等待，我们的审核员正努力保障 Moningm 的安全，也期待帮助你分享你的内容！💚</emphasis>',
					}),
				},
			],
		}
	}

	if (currentProject.status === 'withheld') {
		return {
			type: 'warning',
			header: defineMessage({
				id: 'project.moderation.admonition.withheld.header',
				defaultMessage: '已被工作人员设为未列出',
			}),
			body: [
				{
					type: 'paragraph',
					message: defineMessage({
						id: 'project.moderation.admonition.withheld.body',
						defaultMessage:
							'你的项目不会公开显示，只能通过直接链接访问。{requestedStatus, select, unlisted { 根据你选择的 <visibility-settings-link>可见性设置</visibility-settings-link>，很可能无需采取任何操作。} other { 请先解决所有审核问题，包括下方消息中列出的所有事项，然后再重新提交此项目。}}',
					}),
				},
				{
					type: 'paragraph',
					message: messages.admonitionRejectedSpamNotice,
				},
			],
		}
	}

	if (isRejected(currentProject)) {
		return {
			type: 'critical',
			header: defineMessage({
				id: 'project.moderation.admonition.rejected.header',
				defaultMessage: '需要修改',
			}),
			body: [
				{
					type: 'paragraph',
					message: defineMessage({
						id: 'project.moderation.admonition.rejected.address-all-concerns',
						defaultMessage:
							'请先解决所有审核问题，包括下方消息中列出的所有事项，然后再重新提交此项目。',
					}),
				},
				{
					type: 'paragraph',
					message: messages.admonitionRejectedSpamNotice,
				},
			],
		}
	}

	return null
})

// unused 24-48hr message still defined here for later
defineMessage({
	id: 'project.moderation.admonition.under-review.body.4',
	defaultMessage:
		'我们的目标是在 24–48 小时内完成审核，但部分项目可能会有所延迟。这并不代表你的提交存在问题。',
})

const moderatorSeeUserUi = computed<boolean>({
	get() {
		return flags.value.showModeratorProjectMemberUi
	},
	set(value: boolean) {
		flags.value.showModeratorProjectMemberUi = value
		saveFeatureFlags()
	},
})

watch(
	[currentMember, allMembers],
	() => {
		if (allMembers.value.length > 0 && !canAccess.value) {
			showError({
				fatal: true,
				statusCode: 401,
				statusMessage: formatMessage(
					defineMessage({
						id: 'project.moderation.error.unauthorized',
						defaultMessage: '未授权',
					}),
				),
			})
		}
	},
	{ flush: 'sync', immediate: true },
)

const auth = await useAuth()
const client = injectModrinthClient()
const queryClient = useQueryClient()
const pending = computed(() => thread.value === undefined)

const withdrawModal = ref<InstanceType<typeof ConfirmModal>>()
const canWithdraw = computed(
	() =>
		userFacingUiVisible.value &&
		projectV3.value?.in_review &&
		(staff.value ||
			!!((currentMember.value?.permissions ?? 0) & TeamMemberPermission.EDIT_DETAILS)),
)

const { mutate: withdraw, isPending: isWithdrawing } = useMutation({
	mutationFn: ({ projectId }: { projectId: string; threadId: string }) =>
		client.labrinth.projects_v3.edit(projectId, { in_review: false }),
	onSuccess: () =>
		addNotification({
			title: formatMessage(commonMessages.successLabel),
			text: formatMessage(messages.submissionWithdrawn),
			type: 'success',
		}),
	onError: (err) =>
		addNotification({
			title: formatMessage(commonMessages.errorNotificationTitle),
			text: getErrorDescription(err),
			type: 'error',
		}),
	onSettled: (_, __, { projectId, threadId }) =>
		Promise.all([
			queryClient.invalidateQueries({ queryKey: ['project', 'v2', projectId] }),
			queryClient.invalidateQueries({ queryKey: ['project', 'v3', projectId] }),
			queryClient.invalidateQueries({ queryKey: ['project', projectId] }),
			queryClient.invalidateQueries({ queryKey: ['thread', threadId] }),
		]),
})

function withdrawSubmission() {
	if (canWithdraw.value && !isWithdrawing.value) {
		withdraw({ projectId: projectV3.value.id, threadId: projectV3.value.thread_id })
	}
}

function updateThread(newThread: Labrinth.Threads.v3.Thread | null | undefined) {
	const threadId = newThread?.id ?? project.value?.thread_id
	if (!threadId) return

	queryClient.setQueryData<Labrinth.Threads.v3.Thread | null | undefined>(
		['thread', threadId],
		newThread,
	)
}

async function setStatus(status: Labrinth.Projects.v2.ProjectStatus, reviewReason?: string) {
	if (status === 'processing') {
		return await setProcessing()
	}
	startLoading()
	const projectId = project.value.id
	const threadId = project.value.thread_id

	try {
		if (['approved', 'unlisted', 'private'].includes(status))
			await verifyThreadIssuesForApproval(threadId, client, () => {
				if (project.value.id !== projectId) throw new Error(formatMessage(messages.projectChanged))
			})

		await client.labrinth.projects_v3.edit(projectId, {
			status,
			review_reason: reviewReason,
		})
		await invalidate()
		await queryClient.invalidateQueries({ queryKey: ['thread', threadId] })
		return true
	} catch (err) {
		addNotification({
			title: formatMessage(commonMessages.errorNotificationTitle),
			text: getErrorDescription(err),
			type: 'error',
		})
		return false
	} finally {
		await queryClient.invalidateQueries({ queryKey: ['thread', threadId] })
		stopLoading()
	}
}

function getErrorDescription(err: unknown): string {
	return getApiErrorMessage(err)
}
</script>

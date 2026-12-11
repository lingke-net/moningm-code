<template>
	<NewModal ref="createNoticeModal">
		<template #title>
			<span class="text-lg font-extrabold text-contrast">{{
				editingNotice
					? t('servers.notices.editing-title', '编辑通知 #{id}', { id: editingNotice.id })
					: t('servers.notices.creating-title', '新建通知')
			}}</span>
		</template>
		<div class="flex w-[700px] flex-col gap-3">
			<div class="flex items-center justify-between gap-2">
				<label for="level-selector" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('servers.notices.level', '级别')
					}}</span>
					<span>{{ t('servers.notices.level-description', '决定通知的显示样式。') }}</span>
				</label>
				<Combobox
					id="level-selector"
					v-model="newNoticeLevel"
					class="max-w-[10rem]"
					:options="levelOptions.map((x) => ({ value: x, label: getNoticeLevelName(x.id) }))"
					:display-value="
						newNoticeLevel
							? getNoticeLevelName(newNoticeLevel.id)
							: t('servers.notices.select-level', '选择级别')
					"
					name="通知级别"
				/>
			</div>
			<div v-if="!newNoticeSurvey" class="flex flex-col gap-2">
				<label for="notice-title" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('servers.notices.title', '标题')
					}}</span>
				</label>
				<Input
					id="notice-title"
					v-model="newNoticeTitle"
					:placeholder="t('servers.notices.title-placeholder', '例如：维护通知')"
					autocomplete="off"
				/>
			</div>
			<div class="flex flex-col gap-2">
				<label for="notice-message" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">
						{{
							newNoticeSurvey
								? t('servers.notices.survey-id', '问卷 ID')
								: t('servers.notices.message', '通知内容')
						}}
						<span class="text-brand-red">*</span>
					</span>
				</label>
				<Input
					v-if="newNoticeSurvey"
					id="notice-message"
					v-model="newNoticeMessage"
					:placeholder="t('servers.notices.survey-id-placeholder', '例如：rXGtq2')"
					autocomplete="off"
				/>
				<Textarea v-else id="notice-message" v-model="newNoticeMessage" wrapper-class="h-32" />
			</div>
			<div v-if="!newNoticeSurvey" class="flex items-center justify-between gap-2">
				<label for="dismissable-toggle" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('servers.notices.dismissable', '允许关闭')
					}}</span>
					<span>{{
						t('servers.notices.dismissable-description', '允许用户在面板中关闭此通知。')
					}}</span>
				</label>
				<Toggle id="dismissable-toggle" v-model="newNoticeDismissable" />
			</div>
			<div class="flex items-center justify-between gap-2">
				<label for="scheduled-date" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('servers.notices.announcement-date', '发布时间')
					}}</span>
					<span>{{
						t('servers.notices.announcement-date-description', '留空则立即显示通知。')
					}}</span>
				</label>
				<DateInput
					id="scheduled-date"
					v-model="newNoticeScheduledDate"
					type="datetime-local"
					autocomplete="off"
				/>
			</div>
			<div class="flex items-center justify-between gap-2">
				<label for="expiration-date" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('servers.notices.expiration-date', '过期时间')
					}}</span>
					<span>{{ t('servers.notices.expiration-description', '到期后将自动删除此通知。') }}</span>
				</label>
				<DateInput
					id="expiration-date"
					v-model="newNoticeExpiresDate"
					type="datetime-local"
					autocomplete="off"
				/>
			</div>

			<div v-if="!newNoticeSurvey" class="flex flex-col gap-2">
				<span class="text-lg font-semibold text-contrast">{{
					t('servers.notices.preview', '预览')
				}}</span>
				<ServerNotice
					:level="newNoticeLevel.id"
					:message="
						!trimmedMessage || trimmedMessage.length < 1
							? t('servers.notices.preview-placeholder', '输入通知内容即可预览。')
							: trimmedMessage
					"
					:dismissable="newNoticeDismissable"
					:title="trimmedTitle"
					preview
				/>
			</div>
			<div class="flex gap-2">
				<Button
					v-if="editingNotice"
					type="colored"
					color="brand"
					:disabled="!!noticeSubmitError"
					@click="() => saveChanges()"
				>
					<SaveIcon aria-hidden="true" />
					{{ t('servers.notices.save-changes', '保存更改') }}
				</Button>
				<Button v-else :disabled="!!noticeSubmitError" @click="() => createNotice()">
					<PlusIcon aria-hidden="true" />
					{{ t('servers.notices.create', '创建通知') }}
				</Button>
				<Button @click="createNoticeModal?.hide">
					<XIcon aria-hidden="true" />
					{{ t('servers.notices.cancel', '取消') }}
				</Button>
			</div>
		</div>
	</NewModal>
	<AssignNoticeModal ref="assignNoticeModal" @close="refreshNotices" />
	<div>
		<div class="mb-4 flex items-center justify-between gap-4">
			<h2 class="m-0 text-2xl font-semibold">{{ t('servers.notices.heading', '服务器通知') }}</h2>
			<Button type="colored" color="brand" @click="openNewNoticeModal">
				<PlusIcon />
				{{ t('servers.notices.create', '创建通知') }}
			</Button>
		</div>
		<div>
			<div v-if="!notices || notices.length === 0">
				{{ t('servers.notices.empty', '暂无通知') }}
			</div>
			<div
				v-else
				class="grid grid-cols-[auto_auto_auto] gap-4 md:grid-cols-[min-content_auto_auto_auto_auto_min-content]"
			>
				<div class="col-span-full grid grid-cols-subgrid gap-4 px-4 font-bold text-contrast">
					<div>{{ t('servers.notices.id', '编号') }}</div>
					<div>{{ t('servers.notices.begins', '开始时间') }}</div>
					<div>{{ t('servers.notices.expires', '过期时间') }}</div>
					<div class="hidden md:block">{{ t('servers.notices.level', '级别') }}</div>
					<div class="hidden md:block">{{ t('servers.notices.dismissable', '允许关闭') }}</div>
					<div class="hidden md:block">{{ t('servers.notices.actions', '操作') }}</div>
				</div>
				<div
					v-for="notice in notices"
					:key="`notice-${notice.id}`"
					class="col-span-full grid grid-cols-subgrid gap-4 rounded-2xl bg-bg-raised p-4"
				>
					<div class="col-span-full grid grid-cols-subgrid items-center gap-4">
						<div>
							<CopyCode :text="`${notice.id}`" />
						</div>
						<div class="text-sm">
							<span v-if="notice.announce_at">
								{{ formatDateTimeShortMonth(notice.announce_at) }}
								({{ formatRelativeTime(notice.announce_at) }})
							</span>
							<template v-else>{{ t('servers.notices.never-begins', '不设开始时间') }}</template>
						</div>
						<div class="text-sm">
							<span v-if="notice.expires" v-tooltip="formatDateTime(notice.expires)">
								{{ formatRelativeTime(notice.expires) }}
							</span>
							<template v-else>{{ t('servers.notices.never-expires', '永不过期') }}</template>
						</div>
						<div
							:style="
								NOTICE_LEVELS[notice.level]
									? {
											'--_color': NOTICE_LEVELS[notice.level].colors.text,
											'--_bg-color': NOTICE_LEVELS[notice.level].colors.bg,
										}
									: undefined
							"
						>
							<TagItem>
								{{ NOTICE_LEVELS[notice.level] ? getNoticeLevelName(notice.level) : notice.level }}
							</TagItem>
						</div>
						<div
							:style="{
								'--_color': notice.dismissable ? 'var(--color-green)' : 'var(--color-red)',
								'--_bg-color': notice.dismissable ? 'var(--color-green-bg)' : 'var(--color-red-bg)',
							}"
						>
							<TagItem>
								{{
									t(
										notice.dismissable
											? 'servers.notices.dismissable'
											: 'servers.notices.undismissable',
										notice.dismissable ? '允许关闭' : '禁止关闭',
									)
								}}
							</TagItem>
						</div>
						<div class="col-span-2 flex gap-2 md:col-span-1">
							<Button @click="() => startEditing(notice)">
								<EditIcon /> {{ t('servers.notices.edit', '编辑') }}
							</Button>
							<Button type="colored" color="red" @click="() => deleteNotice(notice)">
								<TrashIcon /> {{ t('servers.notices.delete', '删除') }}
							</Button>
						</div>
					</div>
					<div class="col-span-full grid">
						<ServerNotice
							:level="notice.level"
							:message="notice.message"
							:dismissable="notice.dismissable"
							:title="notice.title ?? undefined"
							preview
						/>
						<div class="mt-4 flex items-center gap-2">
							<span v-if="!notice.assigned || notice.assigned.length === 0">{{
								t('servers.notices.not-assigned', '尚未分配给任何服务器或节点')
							}}</span>
							<span v-else-if="!notice.assigned.some((n) => n.kind === 'server')">
								{{
									t('servers.notices.assigned-nodes', '已分配给 {count} 个节点', {
										count: notice.assigned.filter((n) => n.kind === 'node').length,
									})
								}}
							</span>
							<span v-else-if="!notice.assigned.some((n) => n.kind === 'node')">
								{{
									t('servers.notices.assigned-servers', '已分配给 {count} 台服务器', {
										count: notice.assigned.filter((n) => n.kind === 'server').length,
									})
								}}
							</span>
							<span v-else>
								{{
									t(
										'servers.notices.assigned-both',
										'已分配给 {servers} 台服务器和 {nodes} 个节点',
										{
											servers: notice.assigned.filter((n) => n.kind === 'server').length,
											nodes: notice.assigned.filter((n) => n.kind === 'node').length,
										},
									)
								}}
							</span>
							•
							<button
								class="m-0 flex items-center gap-1 border-none bg-transparent p-0 text-blue hover:underline hover:brightness-125 active:scale-95 active:brightness-150"
								@click="() => startEditing(notice, true)"
							>
								<SettingsIcon />
								{{ t('servers.notices.edit-assignments', '编辑分配对象') }}
							</button>
							<template v-if="notice.dismissed_by.length > 0">
								•
								<span>
									{{
										t('servers.notices.dismissed-by', '已被 {count} 台服务器关闭', {
											count: notice.dismissed_by.length,
										})
									}}
								</span>
							</template>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
</template>
<script setup lang="ts">
import type { Archon } from '@modrinth/api-client'
import { EditIcon, PlusIcon, SaveIcon, SettingsIcon, TrashIcon, XIcon } from '@modrinth/assets'
import {
	Button,
	Combobox,
	CopyCode,
	DateInput,
	injectModrinthClient,
	injectNotificationManager,
	Input,
	NewModal,
	ServerNotice,
	TagItem,
	Textarea,
	Toggle,
	useFormatDateTime,
	useRelativeTime,
} from '@modrinth/ui'
import { NOTICE_LEVELS } from '@modrinth/ui/src/utils/notices.ts'
import dayjs from 'dayjs'
import { computed } from 'vue'

import AssignNoticeModal from '~/components/ui/admin/AssignNoticeModal.vue'
import { useAdminChinese } from '~/composables/admin-chinese'

const { addNotification } = injectNotificationManager()
const client = injectModrinthClient()
const t = useAdminChinese()
const formatRelativeTime = useRelativeTime()
const formatDateTime = useFormatDateTime({
	timeStyle: 'short',
	dateStyle: 'long',
})
const formatDateTimeShortMonth = useFormatDateTime({
	timeStyle: 'short',
	dateStyle: 'medium',
})

type ServerNoticeType = Archon.Notices.v0.ListedNotice

const notices = ref<ServerNoticeType[]>([])
const createNoticeModal = ref<InstanceType<typeof NewModal>>()
const assignNoticeModal = ref<InstanceType<typeof AssignNoticeModal>>()

await refreshNotices()

async function refreshNotices() {
	notices.value = await client.archon.notices_v0.list()
	notices.value.sort((a, b) => {
		const dateDiff = dayjs(b.announce_at).diff(dayjs(a.announce_at))
		if (dateDiff === 0) {
			return b.id - a.id
		}

		return dateDiff
	})
}

const levelOptions = Object.keys(NOTICE_LEVELS).map((x) => ({
	id: x,
	...NOTICE_LEVELS[x],
}))
const noticeLevelNames: Record<string, string> = {
	info: '信息',
	warn: '警告',
	critical: '严重',
	survey: '问卷',
}

function getNoticeLevelName(level: string) {
	return noticeLevelNames[level] ?? level
}

const DATE_TIME_FORMAT = 'YYYY-MM-DDTHH:mm'

const newNoticeLevel = ref(levelOptions[0])
const newNoticeDismissable = ref(false)
const newNoticeMessage = ref('')
const newNoticeScheduledDate = ref<string>()
const newNoticeTitle = ref<string>()
const newNoticeExpiresDate = ref<string>()

function openNewNoticeModal() {
	newNoticeLevel.value = levelOptions[0]
	newNoticeDismissable.value = false
	newNoticeMessage.value = ''
	newNoticeScheduledDate.value = undefined
	newNoticeExpiresDate.value = undefined
	editingNotice.value = undefined
	createNoticeModal.value?.show()
}

const editingNotice = ref<undefined | ServerNoticeType>()

function startEditing(notice: ServerNoticeType, assignments: boolean = false) {
	newNoticeLevel.value = levelOptions.find((x) => x.id === notice.level) ?? levelOptions[0]
	newNoticeDismissable.value = notice.dismissable
	newNoticeMessage.value = notice.message
	newNoticeTitle.value = notice.title ?? undefined
	newNoticeScheduledDate.value = dayjs(notice.announce_at).format(DATE_TIME_FORMAT)
	newNoticeExpiresDate.value = notice.expires
		? dayjs(notice.expires).format(DATE_TIME_FORMAT)
		: undefined
	editingNotice.value = notice
	if (assignments) {
		assignNoticeModal.value?.show?.(notice)
	} else {
		createNoticeModal.value?.show()
	}
}

async function deleteNotice(notice: ServerNoticeType) {
	await client.archon.notices_v0
		.delete(notice.id)
		.then(() => {
			addNotification({
				title: t('servers.notices.deleted', '通知 #{id} 已删除', { id: notice.id }),
				type: 'success',
			})
		})
		.catch((err) => {
			addNotification({
				title: t('servers.notices.delete-error', '删除通知失败'),
				text: err,
				type: 'error',
			})
		})
	await refreshNotices()
}

const trimmedMessage = computed(() => newNoticeMessage.value?.trim())
const trimmedTitle = computed(() => newNoticeTitle.value?.trim())
const newNoticeSurvey = computed(() => newNoticeLevel.value.id === 'survey')

const noticeSubmitError = computed(() => {
	let error: undefined | string
	if (!trimmedMessage.value || trimmedMessage.value.length === 0) {
		error = t('servers.notices.message-required', '请填写通知内容。')
	}
	if (!newNoticeLevel.value) {
		error = t('servers.notices.level-required', '请选择通知级别。')
	}
	return error
})

function validateSubmission(message: string) {
	if (noticeSubmitError.value) {
		addNotification({
			title: message,
			text: noticeSubmitError.value,
			type: 'error',
		})
		return false
	}
	return true
}

async function saveChanges() {
	if (!validateSubmission(t('servers.notices.save-error', '保存通知失败'))) {
		return
	}

	if (!editingNotice.value) return

	await client.archon.notices_v0
		.update(editingNotice.value.id, {
			message: newNoticeMessage.value,
			title: newNoticeSurvey.value ? undefined : trimmedTitle.value,
			level: newNoticeLevel.value.id,
			dismissable: newNoticeSurvey.value ? true : newNoticeDismissable.value,
			announce_at: newNoticeScheduledDate.value
				? dayjs(newNoticeScheduledDate.value).toISOString()
				: dayjs().toISOString(),
			expires: newNoticeExpiresDate.value
				? dayjs(newNoticeExpiresDate.value).toISOString()
				: undefined,
		})
		.catch((err) => {
			addNotification({
				title: t('servers.notices.save-changes-error', '保存通知更改失败'),
				text: err,
				type: 'error',
			})
		})
	await refreshNotices()
	createNoticeModal.value?.hide()
}

async function createNotice() {
	if (!validateSubmission(t('servers.notices.create-error', '创建通知失败'))) {
		return
	}

	await client.archon.notices_v0
		.create({
			message: newNoticeMessage.value,
			title: newNoticeSurvey.value ? undefined : trimmedTitle.value,
			level: newNoticeLevel.value.id,
			dismissable: newNoticeSurvey.value ? true : newNoticeDismissable.value,
			announce_at: newNoticeScheduledDate.value
				? dayjs(newNoticeScheduledDate.value).toISOString()
				: dayjs().toISOString(),
			expires: newNoticeExpiresDate.value
				? dayjs(newNoticeExpiresDate.value).toISOString()
				: undefined,
		})
		.catch((err) => {
			addNotification({
				title: t('servers.notices.create-error', '创建通知失败'),
				text: err,
				type: 'error',
			})
		})
	await refreshNotices()
	createNoticeModal.value?.hide()
}
</script>

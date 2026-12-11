<script setup lang="ts">
import {
	ClipboardCopyIcon,
	ExternalIcon,
	LinkIcon,
	MailIcon,
	MoreVerticalIcon,
	UserPlusIcon,
	UsersIcon,
} from '@modrinth/assets'
import {
	Avatar,
	type ButtonMenuOption,
	injectModrinthClient,
	Table,
	type TableColumn,
	TeleportOverflowMenu,
	useFormatDateTime,
	useRelativeTime,
} from '@modrinth/ui'
import { useQueries } from '@tanstack/vue-query'
import { computed } from 'vue'

import { useAdminChinese } from '~/composables/admin-chinese'
import { useAuthState } from '~/composables/auth'
import { creatorProjectStatsQueryOptions } from '~/composables/creator-project-stats'
import type { SharedInstanceModerationUser } from '~/composables/queries/shared-instance'
import { useCopyText } from '~/composables/shared-instance-moderation'

type ColumnKey = 'username' | 'lastPlayed' | 'joined' | 'method' | 'actions'

const props = defineProps<{
	members: SharedInstanceModerationUser[]
	forceChinese?: boolean
}>()
const t = useAdminChinese()

function uiText(id: string, chinese: string, english: string, values?: Record<string, unknown>) {
	return props.forceChinese ? t(id, chinese, values) : english
}

const client = injectModrinthClient()
const copyText = useCopyText()
const auth = useAuthState()
const formatRelativeTime = useRelativeTime({ style: 'narrow' })
const formatDateTime = useFormatDateTime({ dateStyle: 'medium', timeStyle: 'short' })

const columns: TableColumn<ColumnKey>[] = [
	{ key: 'username', label: uiText('shared-instances.username', '用户名', 'Username') },
	{
		key: 'lastPlayed',
		label: uiText('shared-instances.last-played', '最近游玩', 'Last played'),
		width: '10rem',
		headerClass: 'whitespace-nowrap !px-2',
		cellClass: 'whitespace-nowrap !px-2',
	},
	{
		key: 'joined',
		label: uiText('shared-instances.joined', '加入时间', 'Joined'),
		width: '10rem',
		headerClass: 'whitespace-nowrap !px-2',
		cellClass: 'whitespace-nowrap !px-2',
	},
	{
		key: 'method',
		label: uiText('shared-instances.join-method', '加入方式', 'Join method'),
		width: '12rem',
		headerClass: 'whitespace-nowrap !px-2',
		cellClass: 'whitespace-nowrap !px-2',
	},
	{
		key: 'actions',
		label: uiText('shared-instances.actions', '操作', 'Actions'),
		width: '6rem',
		align: 'right',
	},
]

const isAdmin = computed(() => auth.value.user?.role === 'admin')

const accounts = useQueries({
	queries: computed(() =>
		isAdmin.value
			? props.members.map((member) =>
					creatorProjectStatsQueryOptions.memberAccount(member.id, client),
				)
			: [],
	),
})

function memberEmail(index: number) {
	return accounts.value[index]?.data?.email
}

function memberMethod(member: SharedInstanceModerationUser) {
	if (member.join_type === 'owner')
		return { icon: UsersIcon, label: uiText('shared-instances.owner', '所有者', 'Owner') }
	if (member.join_type === 'link')
		return {
			icon: LinkIcon,
			label: uiText('shared-instances.share-link', '分享链接', 'Share link'),
		}
	return {
		icon: UserPlusIcon,
		label: uiText('shared-instances.direct-invite', '直接邀请', 'Direct invite'),
	}
}

function memberOptions(member: SharedInstanceModerationUser, index: number): ButtonMenuOption[] {
	const email = memberEmail(index)
	return [
		{
			id: 'open',
			type: 'link',
			label: uiText('shared-instances.open-new-tab', '在新标签页中打开', 'Open in new tab'),
			icon: ExternalIcon,
			href: `/user/${encodeURIComponent(member.id)}`,
			target: '_blank',
			rel: 'noopener noreferrer',
		},
		{
			id: 'copy-email',
			label: uiText('shared-instances.copy-email', '复制邮箱', 'Copy email'),
			icon: MailIcon,
			shown: isAdmin.value,
			disabled: !email,
			action: () => {
				if (email)
					void copyText(
						email,
						uiText('shared-instances.email-copied', '邮箱已复制', 'Email copied'),
					)
			},
		},
		{
			id: 'copy-id',
			label: uiText('shared-instances.copy-id', '复制 ID', 'Copy ID'),
			icon: ClipboardCopyIcon,
			action: () =>
				copyText(
					member.id,
					uiText('shared-instances.user-id-copied', '用户 ID 已复制', 'User ID copied'),
				),
		},
	]
}
</script>

<template>
	<div class="overflow-y-auto p-6">
		<Table :columns="columns" :data="members" row-key="id" table-min-width="42rem">
			<template #cell-username="{ row }">
				<NuxtLink
					:to="`/user/${row.id}`"
					target="_blank"
					class="inline-flex min-w-0 max-w-full items-center gap-2 text-primary hover:underline"
				>
					<Avatar
						:src="row.avatar_url"
						:alt="
							uiText('shared-instances.avatar', '{username} 的头像', `${row.username}'s avatar`, {
								username: row.username,
							})
						"
						:tint-by="row.id"
						size="24px"
						circle
						no-shadow
					/>
					<span class="min-w-0 truncate font-medium">{{ row.username }}</span>
				</NuxtLink>
			</template>
			<template #cell-lastPlayed="{ row }">
				<span v-if="row.last_played" v-tooltip="formatDateTime(row.last_played)">
					{{ formatRelativeTime(row.last_played) }}
				</span>
				<span v-else>{{ uiText('shared-instances.never', '从未', 'Never') }}</span>
			</template>
			<template #cell-joined="{ row }">
				<span v-if="row.joined_at" v-tooltip="formatDateTime(row.joined_at)">
					{{ formatRelativeTime(row.joined_at) }}
				</span>
				<span v-else>{{ uiText('shared-instances.unknown', '未知', 'Unknown') }}</span>
			</template>
			<template #cell-method="{ row }">
				<span class="inline-flex min-w-0 items-center gap-2">
					<component :is="memberMethod(row).icon" class="size-5 shrink-0" aria-hidden="true" />
					<span class="min-w-0 truncate">{{ memberMethod(row).label }}</span>
				</span>
			</template>
			<template #cell-actions="{ row, index }">
				<div class="flex justify-end">
					<TeleportOverflowMenu
						type="quiet"
						:label="
							uiText(
								'shared-instances.member-more-options',
								'{username} 的更多选项',
								`More options for ${row.username}`,
								{ username: row.username },
							)
						"
						:options="memberOptions(row, index)"
					>
						<MoreVerticalIcon />
					</TeleportOverflowMenu>
				</div>
			</template>
		</Table>
	</div>
</template>

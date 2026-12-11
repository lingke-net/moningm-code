<template>
	<SharedInstanceInspectorModal
		ref="inspectorModal"
		force-chinese
		@hide="clearInspectorQuery"
		@instance-change="setInspectorQuery"
	/>
	<SharedInstanceBanModal ref="banModal" :username="username" subject="user" force-chinese />

	<div class="normal-page no-sidebar !pb-6">
		<div class="normal-page__content flex flex-col gap-4">
			<header
				class="flex flex-col gap-3 border-0 border-b border-solid border-divider pb-4 sm:flex-row sm:items-center sm:justify-between"
			>
				<div class="flex min-w-0 items-center gap-3">
					<Avatar
						:src="user?.avatar_url"
						:alt="username"
						:tint-by="user?.id ?? userId"
						size="48px"
						circle
					/>
					<h1 class="m-0 min-w-0 truncate text-2xl font-extrabold text-contrast">
						{{ t('shared-instances.user-title', '{username} 的共享实例', { username }) }}
					</h1>
				</div>

				<div class="flex flex-wrap gap-2">
					<ButtonLink :to="`/user/${user?.id ?? userId}`" target="_blank">
						<UserIcon />
						{{ t('shared-instances.user-profile', '用户资料') }}
						<ExternalIcon class="size-4" />
					</ButtonLink>
					<Button
						v-if="blacklist?.blacklisted"
						type="outlined"
						:loading="actionPending"
						@click="unbanUser(userSummary)"
					>
						<UndoIcon />
						{{ t('shared-instances.unban', '解除共享实例封禁') }}
					</Button>
					<Button
						v-else
						type="outlined"
						color="red"
						:disabled="!blacklist"
						:loading="actionPending"
						@click="promptBan"
					>
						<BanIcon />
						{{ t('shared-instances.ban', '封禁共享实例权限') }}
					</Button>
				</div>
			</header>

			<Admonition
				v-if="userError"
				type="critical"
				:header="t('shared-instances.user-load-error', '加载用户失败')"
				:body="
					getRequestErrorMessage(
						userError,
						t('shared-instances.user-load-description', '无法加载该用户。'),
					)
				"
				show-actions-underneath
			>
				<template #actions>
					<Button :disabled="userFetching" @click="refetchUser()">
						<LoaderCircleIcon v-if="userFetching" class="animate-spin" />
						{{ t('shared-instances.retry', '重试') }}
					</Button>
				</template>
			</Admonition>

			<SharedInstanceUserInstancesPanel
				v-else
				:user-id="userId"
				force-chinese
				@inspect="openInspector"
			/>
		</div>
	</div>
</template>

<script setup lang="ts">
import { BanIcon, ExternalIcon, LoaderCircleIcon, UndoIcon, UserIcon } from '@modrinth/assets'
import { Admonition, Avatar, Button, ButtonLink, injectModrinthClient } from '@modrinth/ui'
import { useQuery } from '@tanstack/vue-query'
import { computed, onMounted, onServerPrefetch, ref } from 'vue'

import SharedInstanceInspectorModal from '~/components/ui/moderation/shared-instance-inspector/index.vue'
import SharedInstanceBanModal from '~/components/ui/moderation/SharedInstanceBanModal.vue'
import SharedInstanceUserInstancesPanel from '~/components/ui/moderation/SharedInstanceUserInstancesPanel.vue'
import { useAdminChinese } from '~/composables/admin-chinese'
import { sharedInstanceQueryOptions } from '~/composables/queries/shared-instance'
import { useSharedInstanceModeration } from '~/composables/shared-instance-moderation'
import { getRequestErrorMessage } from '~/helpers/shared-instance-moderation'

const route = useRoute()
const router = useRouter()
const client = injectModrinthClient()
const t = useAdminChinese()
const { pending: actionPending, banUser, unbanUser } = useSharedInstanceModeration()

const userId = computed(() => String(route.params.user ?? ''))
const canLoadUser = computed(() => userId.value.length > 0)
const inspectorModal = ref<InstanceType<typeof SharedInstanceInspectorModal> | null>(null)
const banModal = ref<InstanceType<typeof SharedInstanceBanModal> | null>(null)

const {
	data: user,
	error: userError,
	isFetching: userFetching,
	refetch: refetchUser,
	suspense: userSuspense,
} = useQuery({
	queryKey: computed(() => ['user', 'v3', userId.value] as const),
	queryFn: () => client.labrinth.users_v3.get(userId.value),
	enabled: canLoadUser,
})

const { data: blacklist } = useQuery(
	computed(() => ({
		...sharedInstanceQueryOptions.blacklist(userId.value, client),
		enabled: canLoadUser.value,
	})),
)

const username = computed(() => user.value?.username ?? userId.value)
const userSummary = computed(() => ({
	id: user.value?.id ?? userId.value,
	username: username.value,
}))

useHead({
	title: computed(() =>
		t('shared-instances.page-title', '{username} 的共享实例 - Moningm', {
			username: username.value,
		}),
	),
})

onServerPrefetch(userSuspense)

onMounted(() => {
	const instanceId = route.query.instance
	if (typeof instanceId !== 'string' || !instanceId) return
	const version = Number(route.query.version)
	inspectorModal.value?.show(instanceId, {
		version: Number.isInteger(version) ? version : undefined,
	})
})

function openInspector(instanceId: string, reportedVersions: number[]) {
	inspectorModal.value?.show(instanceId, { reportedVersions })
	setInspectorQuery(instanceId)
}

function setInspectorQuery(instanceId: string) {
	void router.replace({ query: { ...route.query, instance: instanceId, version: undefined } })
}

function clearInspectorQuery() {
	if (route.query.instance === undefined) return
	void router.replace({ query: { ...route.query, instance: undefined, version: undefined } })
}

async function promptBan() {
	if (!(await banModal.value?.prompt())) return
	await banUser(userSummary.value)
}
</script>

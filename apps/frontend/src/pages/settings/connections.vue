<script setup lang="ts">
import type { Labrinth } from '@modrinth/api-client'
import { Button, injectModrinthClient, injectNotificationManager } from '@modrinth/ui'
import { useMutation, useQuery } from '@tanstack/vue-query'

const client = injectModrinthClient()
const { addNotification } = injectNotificationManager()
const route = useRoute()

const connectionQuery = useQuery({
	queryKey: ['sync', 'modrinth'] as const,
	queryFn: () => client.labrinth.sync_v3.getModrinthConnection(),
})

const jobId = ref<string | null>(null)
const job = ref<Labrinth.Sync.v3.SyncJob | null>(null)

const jobQuery = useQuery({
	queryKey: computed(() => ['sync', 'job', jobId.value] as const),
	queryFn: () => client.labrinth.sync_v3.getJob(jobId.value!),
	enabled: computed(() => jobId.value !== null),
	refetchInterval: (query) => {
		const status = query.state.data?.status
		return status === 'queued' || status === 'running' ? 2000 : false
	},
})

watch(
	() => jobQuery.data.value,
	(value) => {
		if (value) job.value = value
	},
)

const connectMutation = useMutation({
	mutationFn: () => client.labrinth.sync_v3.connectModrinth('/settings/connections'),
	onSuccess: ({ url }) => {
		window.location.href = url
	},
	onError: (error) => {
		addNotification({
			title: 'Could not connect Modrinth',
			text: error instanceof Error ? error.message : String(error),
			type: 'error',
		})
	},
})

const disconnectMutation = useMutation({
	mutationFn: () => client.labrinth.sync_v3.disconnectModrinth(),
	onSuccess: () => connectionQuery.refetch(),
})

const syncMutation = useMutation({
	mutationFn: () => client.labrinth.sync_v3.startModrinthSync({}),
	onSuccess: ({ job_id }) => {
		jobId.value = job_id
		job.value = null
	},
	onError: (error) => {
		addNotification({
			title: 'Could not start sync',
			text: error instanceof Error ? error.message : String(error),
			type: 'error',
		})
	},
})

onMounted(() => {
	if (route.query.modrinth === 'connected') {
		addNotification({
			title: 'Modrinth connected',
			text: 'Your Modrinth account is now connected.',
			type: 'success',
		})
	}
})

const stats = computed(() => job.value?.stats ?? {})
</script>

<template>
	<div class="flex flex-col gap-4">
		<h1 class="m-0 text-2xl font-semibold">导入与链接</h1>

		<section class="card flex flex-col gap-3">
			<h2 class="m-0 text-lg font-semibold">导入来自 Modrinth</h2>
			<p class="m-0 text-secondary">
				连接你的 Modrinth 账号以导入你的项目和版本。导入的项目在你审核并提交之前是私密的。
			</p>

			<div v-if="connectionQuery.isLoading.value">加载内容中…</div>
			<div v-else-if="!connectionQuery.data.value?.connected" class="flex flex-col gap-2">
				<Button
					type="colored"
					color="brand"
					:disabled="connectMutation.isPending.value"
					@click="connectMutation.mutate()"
				>
					连接你的 Modrinth 账户
				</Button>
			</div>
			<div v-else class="flex flex-col gap-2">
				<div>
					Connected as
					<strong>{{
						connectionQuery.data.value.external_username ??
						connectionQuery.data.value.external_user_id
					}}</strong>
				</div>
				<div class="text-secondary">
					Synced {{ connectionQuery.data.value.synced_projects }} projects,
					{{ connectionQuery.data.value.synced_versions }} versions.
				</div>
				<div v-if="connectionQuery.data.value.needs_reconnect" class="text-red">
					The Modrinth token expired. Reconnect the account to continue syncing.
				</div>
				<div class="flex gap-2">
					<Button
						type="colored"
						color="brand"
						:disabled="syncMutation.isPending.value || job?.status === 'running'"
						@click="syncMutation.mutate()"
					>
						Sync now
					</Button>
					<Button
						:disabled="disconnectMutation.isPending.value"
						@click="disconnectMutation.mutate()"
					>
						Disconnect
					</Button>
					<Button
						v-if="connectionQuery.data.value.needs_reconnect"
						:disabled="connectMutation.isPending.value"
						@click="connectMutation.mutate()"
					>
						Reconnect
					</Button>
				</div>
				<div v-if="job" class="rounded-lg bg-bg-raised p-3 text-sm">
					<div>Status: {{ job.status }}</div>
					<div v-if="stats.projects_total != null">
						Projects: {{ stats.projects_done ?? 0 }} / {{ stats.projects_total }}, failed
						{{ stats.projects_failed ?? 0 }}
					</div>
					<div v-if="stats.versions_imported != null">
						Versions: {{ stats.versions_imported }}, files: {{ stats.files_imported ?? 0 }}
					</div>
					<div v-if="job.error" class="text-red">{{ job.error }}</div>
					<ul v-if="job.errors.length" class="m-0 mt-2 list-disc pl-5 text-red">
						<li v-for="(error, index) in job.errors.slice(0, 10)" :key="index">
							{{ error.external_project_id ?? 'project' }}: {{ error.message }}
						</li>
					</ul>
				</div>
			</div>
		</section>
	</div>
</template>

<script setup lang="ts">
import type { Labrinth } from '@modrinth/api-client'
import { Button, injectModrinthClient, injectNotificationManager, Input } from '@modrinth/ui'
import { useMutation, useQuery } from '@tanstack/vue-query'

const client = injectModrinthClient()
const { addNotification } = injectNotificationManager()

const search = ref('')
const provider = ref('')
const selected = ref<Labrinth.Admin.Projects.AdminProject | null>(null)
const newOwner = ref('')
const removePreviousOwner = ref(false)

const projectsQuery = useQuery({
	queryKey: computed(() => ['admin', 'projects', search.value, provider.value] as const),
	queryFn: () =>
		client.labrinth.admin_projects_internal.list({
			query: search.value || undefined,
			provider: provider.value || undefined,
		}),
})

const changeOwnerMutation = useMutation({
	mutationFn: () => {
		const project = selected.value
		if (!project) throw new Error('No project selected')
		if (!newOwner.value.trim()) throw new Error('Owner user id is required')
		return client.labrinth.admin_projects_internal.changeOwner(project.id, {
			owner_user_id: newOwner.value.trim(),
			remove_previous_owner: removePreviousOwner.value,
		})
	},
	onSuccess: async () => {
		await projectsQuery.refetch()
		selected.value = null
		newOwner.value = ''
		addNotification({
			title: 'Owner updated',
			text: 'Project ownership transferred.',
			type: 'success',
		})
	},
	onError: (error) => {
		addNotification({
			title: 'Could not change owner',
			text: error instanceof Error ? error.message : String(error),
			type: 'error',
		})
	},
})

const cfOwner = ref('')
const cfProjectIds = ref('')
const cfAuthorIds = ref('')
const cfJobId = ref<string | null>(null)

const cfMutation = useMutation({
	mutationFn: () => {
		const projectIds = cfProjectIds.value
			.split(',')
			.map((id) => Number(id.trim()))
			.filter((id) => Number.isFinite(id) && id > 0)
		const authorIds = cfAuthorIds.value
			.split(',')
			.map((id) => Number(id.trim()))
			.filter((id) => Number.isFinite(id) && id > 0)
		return client.labrinth.sync_internal.startCurseForgeSync({
			owner_user_id: cfOwner.value.trim() || undefined,
			project_ids: projectIds,
			author_ids: authorIds,
		})
	},
	onSuccess: ({ job_id }) => {
		cfJobId.value = job_id
		addNotification({ title: 'CurseForge sync started', text: job_id, type: 'success' })
	},
	onError: (error) => {
		addNotification({
			title: 'Could not start CurseForge sync',
			text: error instanceof Error ? error.message : String(error),
			type: 'error',
		})
	},
})
</script>

<template>
	<div class="flex flex-col gap-4">
		<h1 class="m-0 text-2xl font-semibold">Projects</h1>

		<div class="card flex flex-wrap items-end gap-3">
			<Input v-model="search" placeholder="Search project name or slug" class="min-w-[20rem]" />
			<select v-model="provider" class="rounded-lg bg-bg-raised p-2">
				<option value="">All sources</option>
				<option value="modrinth">Modrinth</option>
				<option value="curseforge">CurseForge</option>
			</select>
			<Button @click="projectsQuery.refetch()">Search</Button>
		</div>

		<div class="grid gap-4 lg:grid-cols-[1fr_22rem]">
			<div class="card overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead>
						<tr class="border-0 border-b border-solid border-divider">
							<th class="p-2">Project</th>
							<th class="p-2">Owner</th>
							<th class="p-2">Source</th>
							<th class="p-2" />
						</tr>
					</thead>
					<tbody>
						<tr v-for="project in projectsQuery.data.value?.projects ?? []" :key="project.id">
							<td class="p-2">{{ project.name }}</td>
							<td class="p-2">{{ project.owner_username ?? project.owner_id ?? '—' }}</td>
							<td class="p-2">
								{{ project.provider ?? 'local' }}
								<span v-if="project.external_project_id">#{{ project.external_project_id }}</span>
							</td>
							<td class="p-2">
								<Button size="sm" @click="selected = project">Change owner</Button>
							</td>
						</tr>
					</tbody>
				</table>
				<div class="p-2 text-secondary">Total: {{ projectsQuery.data.value?.total ?? 0 }}</div>
			</div>

			<div class="flex flex-col gap-4">
				<form
					v-if="selected"
					class="card flex flex-col gap-3"
					@submit.prevent="changeOwnerMutation.mutate()"
				>
					<h2 class="m-0 text-lg font-semibold">Change owner: {{ selected.name }}</h2>
					<Input v-model="newOwner" placeholder="New owner user id" />
					<label class="flex items-center gap-2">
						<input v-model="removePreviousOwner" type="checkbox" />
						<span>Remove previous owner</span>
					</label>
					<Button
						type="colored"
						color="brand"
						native-type="submit"
						:disabled="changeOwnerMutation.isPending.value"
					>
						Transfer
					</Button>
				</form>

				<form class="card flex flex-col gap-3" @submit.prevent="cfMutation.mutate()">
					<h2 class="m-0 text-lg font-semibold">CurseForge import</h2>
					<Input v-model="cfOwner" placeholder="Owner user id (optional)" />
					<Input v-model="cfProjectIds" placeholder="Project IDs, comma separated" />
					<Input v-model="cfAuthorIds" placeholder="Author IDs, comma separated" />
					<Button
						type="colored"
						color="brand"
						native-type="submit"
						:disabled="cfMutation.isPending.value"
					>
						Start import
					</Button>
					<div v-if="cfJobId" class="text-secondary">Job: {{ cfJobId }}</div>
				</form>
			</div>
		</div>
	</div>
</template>

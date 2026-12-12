<script setup lang="ts">
import type { Labrinth } from '@modrinth/api-client'
import { Button, injectModrinthClient, injectNotificationManager, Input } from '@modrinth/ui'
import { useMutation, useQuery } from '@tanstack/vue-query'

const client = injectModrinthClient()
const { addNotification } = injectNotificationManager()

const search = ref('')
const limit = ref(25)
const offset = ref(0)

const usersQuery = useQuery({
	queryKey: computed(() => ['admin', 'users', search.value, limit.value, offset.value] as const),
	queryFn: () =>
		client.labrinth.admin_users_internal.list({
			query: search.value || undefined,
			limit: limit.value,
			offset: offset.value,
		}),
})

const selected = ref<Labrinth.Admin.Users.AdminUser | null>(null)
const form = reactive({
	username: '',
	email: '',
	password: '',
	avatar_url: '',
	role: 'developer' as Labrinth.Admin.Users.AdminUser['role'],
	banned: false,
	ban_reason: '',
})

function select(user: Labrinth.Admin.Users.AdminUser) {
	selected.value = user
	form.username = user.username
	form.email = user.email ?? ''
	form.password = ''
	form.avatar_url = user.avatar_url ?? ''
	form.role = user.role
	form.banned = user.locked
	form.ban_reason = user.lock_reason ?? ''
}

const saveMutation = useMutation({
	mutationFn: () => {
		const user = selected.value
		if (!user) throw new Error('No user selected')
		return client.labrinth.admin_users_internal.edit(user.id, {
			username: form.username !== user.username ? form.username : undefined,
			email: form.email !== (user.email ?? '') ? form.email : undefined,
			password: form.password || undefined,
			avatar_url: form.avatar_url !== (user.avatar_url ?? '') ? form.avatar_url : undefined,
			role: form.role !== user.role ? form.role : undefined,
			banned: form.banned !== user.locked ? form.banned : undefined,
			ban_reason: form.banned ? form.ban_reason || undefined : undefined,
		})
	},
	onSuccess: async () => {
		await usersQuery.refetch()
		if (selected.value) {
			const updated = await usersQuery.data.value?.users.find(
				(user) => user.id === selected.value?.id,
			)
			if (updated) select(updated)
		}
		addNotification({ title: 'Saved', text: 'User updated.', type: 'success' })
	},
	onError: (error) => {
		addNotification({
			title: 'Could not save user',
			text: error instanceof Error ? error.message : String(error),
			type: 'error',
		})
	},
})

async function uploadAvatar(event: Event) {
	const input = event.target as HTMLInputElement
	const file = input.files?.[0]
	const user = selected.value
	if (!file || !user) return
	const ext = file.name.split('.').pop()?.toLowerCase()
	if (!ext) return
	try {
		await client.labrinth.admin_users_internal.uploadAvatar(user.id, file, ext).promise
		await usersQuery.refetch()
		addNotification({ title: 'Saved', text: 'Avatar updated.', type: 'success' })
	} catch (error) {
		addNotification({
			title: 'Could not upload avatar',
			text: error instanceof Error ? error.message : String(error),
			type: 'error',
		})
	} finally {
		input.value = ''
	}
}

function nextPage() {
	offset.value += limit.value
}
function previousPage() {
	offset.value = Math.max(0, offset.value - limit.value)
}
</script>

<template>
	<div class="flex flex-col gap-4">
		<h1 class="m-0 text-2xl font-semibold">Users</h1>

		<div class="card flex flex-wrap items-end gap-3">
			<Input v-model="search" placeholder="Search username or email" class="min-w-[20rem]" />
			<Button @click="usersQuery.refetch()">Search</Button>
			<Button :disabled="offset === 0" @click="previousPage">Previous</Button>
			<Button :disabled="(usersQuery.data.value?.total ?? 0) <= offset + limit" @click="nextPage">
				Next
			</Button>
		</div>

		<div class="grid gap-4 lg:grid-cols-[1fr_22rem]">
			<div class="card overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead>
						<tr class="border-0 border-b border-solid border-divider">
							<th class="p-2">Username</th>
							<th class="p-2">Email</th>
							<th class="p-2">Role</th>
							<th class="p-2">Status</th>
							<th class="p-2" />
						</tr>
					</thead>
					<tbody>
						<tr v-for="user in usersQuery.data.value?.users ?? []" :key="user.id">
							<td class="p-2">{{ user.username }}</td>
							<td class="p-2">{{ user.email ?? '—' }}</td>
							<td class="p-2">{{ user.role }}</td>
							<td class="p-2">{{ user.locked ? 'Banned' : 'Active' }}</td>
							<td class="p-2">
								<Button size="sm" @click="select(user)">Edit</Button>
							</td>
						</tr>
					</tbody>
				</table>
				<div v-if="usersQuery.isLoading.value" class="p-2">Loading…</div>
				<div class="p-2 text-secondary">Total: {{ usersQuery.data.value?.total ?? 0 }}</div>
			</div>

			<form
				v-if="selected"
				class="card flex flex-col gap-3"
				@submit.prevent="saveMutation.mutate()"
			>
				<h2 class="m-0 text-lg font-semibold">Edit {{ selected.username }}</h2>
				<label class="flex flex-col gap-1">
					<span>Username</span>
					<Input v-model="form.username" />
				</label>
				<label class="flex flex-col gap-1">
					<span>Email</span>
					<Input v-model="form.email" type="email" />
				</label>
				<label class="flex flex-col gap-1">
					<span>New password (optional)</span>
					<Input v-model="form.password" type="password" />
				</label>
				<label class="flex flex-col gap-1">
					<span>Avatar URL</span>
					<Input v-model="form.avatar_url" placeholder="https://…" />
				</label>
				<label class="flex flex-col gap-1">
					<span>Or upload avatar</span>
					<input
						type="file"
						accept="image/png,image/jpeg,image/gif,image/webp"
						@change="uploadAvatar"
					/>
				</label>
				<label class="flex flex-col gap-1">
					<span>Role</span>
					<select v-model="form.role" class="rounded-lg bg-bg-raised p-2">
						<option value="developer">None</option>
						<option value="moderator">Content Moderator</option>
						<option value="admin">Moningm Team</option>
					</select>
				</label>
				<label class="flex items-center gap-2">
					<input v-model="form.banned" type="checkbox" />
					<span>Banned</span>
				</label>
				<Input v-if="form.banned" v-model="form.ban_reason" placeholder="Ban reason" />
				<Button
					type="colored"
					color="brand"
					native-type="submit"
					:disabled="saveMutation.isPending.value"
				>
					Save
				</Button>
			</form>
		</div>
	</div>
</template>

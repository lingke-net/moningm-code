<template>
	<TransferModal ref="transferModal" @success="refreshHistory" />
	<ConfirmModal
		ref="cancelModal"
		:title="
			t('servers.transfers.cancel-confirm-title', '取消转移批次 #{id}？', {
				id: cancellingBatchId ?? '',
			})
		"
		:description="
			t(
				'servers.transfers.cancel-confirm-description',
				'此操作将取消该批次中的所有转移，且无法撤销。',
			)
		"
		:proceed-icon="XCircleIcon"
		:proceed-label="t('servers.transfers.cancel', '取消迁移')"
		@proceed="confirmCancel"
	/>
	<div>
		<div class="mb-4 flex items-center justify-between gap-4">
			<h2 class="m-0 text-2xl font-semibold">{{ t('servers.transfers.title', '服务器迁移') }}</h2>
			<Button type="colored" color="brand" @click="openTransferModal">
				<PlusIcon />
				{{ t('servers.transfers.new', '新建迁移') }}
			</Button>
		</div>
		<div>
			<div v-if="loading" class="py-8 text-center text-secondary">
				{{ t('servers.transfers.loading', '正在加载迁移记录…') }}
			</div>
			<div v-else-if="error" class="py-8 text-center text-red">
				{{ error }}
			</div>
			<div v-else-if="!batches || batches.length === 0" class="py-8 text-center text-secondary">
				{{ t('servers.transfers.empty', '没有找到迁移批次。') }}
			</div>
			<div v-else class="flex flex-col gap-3">
				<div
					v-for="batch in batches"
					:key="`batch-${batch.id}`"
					class="relative overflow-clip rounded-xl bg-bg-raised p-4"
				>
					<div class="absolute bottom-0 left-0 top-0 w-1" :class="getStatusColor(batch)" />
					<div class="ml-2 flex flex-col gap-2">
						<div class="flex items-center justify-between gap-4">
							<div class="flex items-center gap-3">
								<Avatar
									v-if="getUserById(batch.created_by)"
									:src="getUserById(batch.created_by)?.avatar_url"
									:alt="getUserById(batch.created_by)?.username"
									size="32px"
									circle
								/>
								<div v-else class="h-8 w-8 rounded-full bg-button-bg" />
								<div class="flex flex-col">
									<span class="font-semibold text-contrast">
										{{ t('servers.transfers.batch', '批次 #{id}', { id: batch.id }) }}
									</span>
									<span class="text-sm text-secondary">
										{{
											t('servers.transfers.created-by', '发起人：{name}', {
												name: getUserById(batch.created_by)?.username || batch.created_by,
											})
										}}
									</span>
								</div>
							</div>
							<div class="flex items-center gap-3">
								<div
									:style="{
										'--_color': getStatusStyle(batch).color,
										'--_bg-color': getStatusStyle(batch).bg,
									}"
								>
									<TagItem>
										{{ getStatusLabel(batch) }}
									</TagItem>
								</div>
								<span class="text-sm text-secondary">
									{{ t('servers.transfers.count', '{count} 项迁移', { count: batch.log_count }) }}
								</span>
								<Button
									v-if="canCancel(batch)"
									type="quiet"
									color="red"
									class="!text-red [&>svg]:!text-red"
									@click="showCancelModal(batch.id)"
								>
									<XCircleIcon />
									{{ t('servers.transfers.cancel', '取消迁移') }}
								</Button>
							</div>
						</div>
						<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-secondary">
							<span v-tooltip="formatDateTime(batch.created_at)">
								{{
									t('servers.transfers.created', '创建于 {time}', {
										time: formatRelativeTime(batch.created_at),
									})
								}}
							</span>
							<span>•</span>
							<span v-tooltip="formatDateTime(batch.scheduled_at)">
								{{
									t('servers.transfers.scheduled', '计划于 {time}', {
										time: formatRelativeTime(batch.scheduled_at),
									})
								}}
							</span>
							<template v-if="batch.provision_options?.region">
								<span>•</span>
								<span>{{
									t('servers.transfers.region', '区域：{region}', {
										region: batch.provision_options.region,
									})
								}}</span>
							</template>
							<template v-if="batch.provision_options?.node_tags?.length">
								<span>•</span>
								<span>{{
									t('servers.transfers.tags', '标签：{tags}', {
										tags: batch.provision_options.node_tags.join('、'),
									})
								}}</span>
							</template>
						</div>
						<div v-if="batch.reason" class="text-sm">
							<span class="text-secondary">{{ t('servers.transfers.reason', '原因：') }}</span>
							<span class="ml-1 text-contrast">{{ truncateReason(batch.reason) }}</span>
						</div>
					</div>
				</div>
			</div>
			<!-- Pagination -->
			<div v-if="totalPages > 1" class="mt-6 flex justify-center">
				<Pagination :page="currentPage" :count="totalPages" @switch-page="goToPage" />
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { type Archon, getApiErrorMessage } from '@modrinth/api-client'
import { PlusIcon, XCircleIcon } from '@modrinth/assets'
import {
	Avatar,
	Button,
	ConfirmModal,
	injectModrinthClient,
	injectNotificationManager,
	Pagination,
	TagItem,
	useFormatDateTime,
	useRelativeTime,
} from '@modrinth/ui'
import type { User } from '@modrinth/utils'
import dayjs from 'dayjs'
import { computed, ref } from 'vue'

import TransferModal from '~/components/ui/admin/TransferModal.vue'
import { useAdminChinese } from '~/composables/admin-chinese'

const { addNotification } = injectNotificationManager()
const client = injectModrinthClient()
const t = useAdminChinese()
const formatRelativeTime = useRelativeTime()
const formatDateTime = useFormatDateTime({
	timeStyle: 'short',
	dateStyle: 'long',
})

type TransferBatch = Archon.Transfers.Internal.TransferLogBatchEntry

const transferModal = ref<InstanceType<typeof TransferModal>>()
const cancelModal = ref<InstanceType<typeof ConfirmModal>>()

const batches = ref<TransferBatch[]>([])
const total = ref(0)
const currentPage = ref(1)
const pageSize = 100
const loading = ref(true)
const error = ref<string | null>(null)

const users = ref<User[]>([])
const userMap = computed(() => new Map(users.value.map((u) => [u.id, u])))

const cancellingBatchId = ref<number | null>(null)

const totalPages = computed(() => Math.ceil(total.value / pageSize))

async function refreshHistory() {
	loading.value = true
	error.value = null
	try {
		const data = await client.archon.transfers_internal.history({
			page: currentPage.value,
			page_size: pageSize,
		})
		batches.value = data.batches || []
		total.value = data.total || 0

		// Fetch users for avatars
		const userIds = [...new Set(batches.value.map((b) => b.created_by))]
		if (userIds.length > 0) {
			try {
				const fetchedUsers = (await useBaseFetch(`users?ids=${JSON.stringify(userIds)}`)) as User[]
				users.value = fetchedUsers
			} catch {
				// Silently fail - we'll just show user IDs instead
			}
		}
	} catch (err: any) {
		error.value = getApiErrorMessage(err)
	} finally {
		loading.value = false
	}
}

function goToPage(page: number) {
	currentPage.value = page
	void refreshHistory()
}

await refreshHistory()

function getUserById(id: string): User | undefined {
	return userMap.value.get(id)
}

function getStatus(batch: TransferBatch): 'cancelled' | 'scheduled' | 'pending' {
	if (batch.cancelled) return 'cancelled'
	// Scheduled if less than 1 minute in the future (to account for processing)
	const scheduledTime = dayjs(batch.scheduled_at)
	const oneMinuteFromNow = dayjs().add(1, 'minute')
	if (scheduledTime.isBefore(oneMinuteFromNow)) return 'scheduled'
	return 'pending'
}

function getStatusLabel(batch: TransferBatch): string {
	const status = getStatus(batch)
	switch (status) {
		case 'cancelled':
			return t('servers.transfers.status.cancelled', '已取消')
		case 'scheduled':
			return t('servers.transfers.status.scheduled', '已排期')
		case 'pending':
			return t('servers.transfers.status.pending', '等待中')
	}
}

function getStatusColor(batch: TransferBatch): string {
	const status = getStatus(batch)
	switch (status) {
		case 'cancelled':
			return 'bg-red'
		case 'scheduled':
			return 'bg-orange'
		case 'pending':
			return 'bg-blue'
	}
}

function getStatusStyle(batch: TransferBatch): { color: string; bg: string } {
	const status = getStatus(batch)
	switch (status) {
		case 'cancelled':
			return { color: 'var(--color-red)', bg: 'var(--color-red-bg)' }
		case 'scheduled':
			return { color: 'var(--color-orange)', bg: 'var(--color-orange-bg)' }
		case 'pending':
			return { color: 'var(--color-blue)', bg: 'var(--color-blue-bg)' }
	}
}

function canCancel(batch: TransferBatch): boolean {
	if (batch.cancelled) return false
	// can only cancel if more than 1 minute in the future
	const scheduledTime = dayjs(batch.scheduled_at)
	const oneMinuteFromNow = dayjs().add(1, 'minute')
	return scheduledTime.isAfter(oneMinuteFromNow)
}

function truncateReason(reason: string): string {
	if (reason.length <= 100) return reason
	return reason.slice(0, 100) + '...'
}

function openTransferModal(event?: Event) {
	transferModal.value?.show(event)
}

function showCancelModal(batchId: number) {
	cancellingBatchId.value = batchId
	cancelModal.value?.show()
}

async function confirmCancel() {
	if (!cancellingBatchId.value) return
	try {
		await client.archon.transfers_internal.cancel({
			batch_ids: [cancellingBatchId.value],
		})
		addNotification({
			title: t('servers.transfers.cancelled', '迁移已取消'),
			text: t('servers.transfers.cancelled-description', '批次 #{id} 已取消。', {
				id: cancellingBatchId.value,
			}),
			type: 'success',
		})
		cancellingBatchId.value = null
		await refreshHistory()
	} catch (err: any) {
		addNotification({
			title: t('servers.transfers.cancel-error', '取消迁移失败'),
			text: getApiErrorMessage(err),
			type: 'error',
		})
	}
}
</script>

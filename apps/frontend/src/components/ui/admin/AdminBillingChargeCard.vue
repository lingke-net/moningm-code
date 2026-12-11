<template>
	<div class="relative overflow-clip rounded-xl bg-bg px-4 py-3">
		<div
			class="absolute bottom-0 left-0 top-0 w-1"
			:class="
				charge.type === 'refund' ? 'bg-purple' : (chargeStatuses[charge.status]?.color ?? 'bg-blue')
			"
		/>
		<div class="grid w-full grid-cols-[1fr_auto] items-center gap-4">
			<div class="flex flex-col gap-2">
				<span>
					<span class="font-bold text-contrast">
						{{ getStatusLabel(charge.status) }}
					</span>
					<span class="text-secondary opacity-50">•</span>
					<span>
						<template v-if="charge.type === 'refund'">{{ t('billing.refund', '退款') }}</template>
						<template v-else-if="charge.type === 'subscription'">
							<template v-if="charge.status === 'cancelled'">{{
								t('billing.subscription', '订阅')
							}}</template>
							<template v-else-if="isLatestCharge">{{
								t('billing.subscription-started', '订阅已开始')
							}}</template>
							<template v-else>{{ t('billing.subscription-renewal', '订阅续费') }}</template>
						</template>
						<template v-else-if="charge.type === 'one-time'">{{
							t('billing.one-time-charge', '一次性扣款')
						}}</template>
						<template v-else-if="charge.type === 'proration'">{{
							t('billing.proration-charge', '按比例计费')
						}}</template>
						<template v-else>{{ getStatusLabel(charge.status) }}</template>
					</span>
					<template v-if="charge.status !== 'cancelled'">
						<span class="text-secondary opacity-50">•</span>
						{{ formatPrice(charge.amount, charge.currency_code) }}
					</template>
				</span>
				<span
					v-if="productMetadata && productMetadata.type === 'pyro'"
					class="flex items-center gap-1 text-sm text-secondary"
				>
					<span class="font-bold">{{ t('billing.product', '产品：') }}</span>
					<span v-if="productMetadata.ram">{{ productMetadata.ram / 1024 }}GB RAM</span>
					<span v-else>{{ t('billing.unknown-ram', '未知内存') }}</span>
					<span class="text-secondary opacity-50">•</span>
					<span v-if="productMetadata.cpu">{{ productMetadata.cpu }} vCPU</span>
					<span v-else>{{ t('billing.unknown-cpu', '未知 CPU') }}</span>
					<span class="text-secondary opacity-50">•</span>
					<span v-if="productMetadata.storage">{{ productMetadata.storage / 1024 }}GB Storage</span>
					<span v-else>{{ t('billing.unknown-storage', '未知存储空间') }}</span>
					<span class="text-secondary opacity-50">•</span>
					<span v-if="productMetadata.swap">{{ productMetadata.swap }}MB Swap</span>
					<span v-else>{{ t('billing.unknown-swap', '未知交换空间') }}</span>
				</span>
				<span class="text-sm text-secondary">
					<span
						v-if="charge.status === 'cancelled' && dayjs(charge.due).isBefore(dayjs())"
						class="font-bold"
					>
						{{ t('billing.ended', '已结束：') }}
					</span>
					<span v-else-if="charge.status === 'cancelled'" class="font-bold">{{
						t('billing.ends', '结束：')
					}}</span>
					<span v-else-if="charge.type === 'refund'" class="font-bold">{{
						t('billing.issued', '发放：')
					}}</span>
					<span v-else class="font-bold">{{ t('billing.due', '到期：') }}</span>
					{{ formatDateTime(charge.due) }}
					<span class="text-secondary">({{ formatRelativeTime(charge.due) }}) </span>
				</span>
				<span v-if="charge.last_attempt != null" class="text-sm text-secondary">
					<span v-if="charge.status === 'failed'" class="font-bold">{{
						t('billing.last-attempt', '上次尝试：')
					}}</span>
					<span v-else class="font-bold">{{ t('billing.charged', '扣款时间：') }}</span>
					{{ formatDateTime(charge.last_attempt) }}
					<span class="text-secondary">({{ formatRelativeTime(charge.last_attempt) }}) </span>
				</span>
				<div class="flex w-full items-center gap-1 text-xs text-secondary">
					{{ getStatusLabel(charge.status) }}
					<span class="text-secondary opacity-50">•</span>
					{{ getChargeTypeLabel(charge.type) }}
					<span class="text-secondary opacity-50">•</span>
					{{ formatPrice(charge.amount, charge.currency_code) }}
					<span class="text-secondary opacity-50">•</span>

					{{ formatDateTimeShort(charge.due) }}
					<template v-if="charge.subscription_interval">
						<span class="text-secondary opacity-50">•</span>
						{{ charge.subscription_interval }}
					</template>
				</div>
			</div>
			<div class="flex gap-2">
				<Button v-if="isRefunded" disabled
					><CheckIcon />{{ t('billing.charge-refunded', '已退款') }}</Button
				>
				<Button
					v-else-if="charge.status === 'succeeded' && charge.type !== 'refund'"
					class="!text-red [&>svg]:!text-red"
					@click="emit('refund', charge)"
				>
					<CurrencyIcon />
					{{ t('billing.refund-options', '退款选项') }}
				</Button>
				<Button
					v-else-if="charge.status === 'failed' || charge.status === 'open'"
					class="!text-red [&>svg]:!text-red"
					@click="emit('modify', charge, subscription)"
				>
					<CurrencyIcon />
					{{ t('billing.modify-charge', '修改扣款') }}
				</Button>
			</div>
		</div>
	</div>
</template>
<script setup lang="ts">
import type { Labrinth } from '@modrinth/api-client'
import { CheckIcon, CurrencyIcon } from '@modrinth/assets'
import { Button, useFormatDateTime, useFormatPrice, useRelativeTime } from '@modrinth/ui'
import dayjs from 'dayjs'

import { useAdminChinese } from '~/composables/admin-chinese'
import { products } from '~/generated/state.json'

const props = defineProps<{
	charge: Labrinth.Billing.Internal.Charge
	subscription: Labrinth.Billing.Internal.UserSubscription
	allCharges: Labrinth.Billing.Internal.Charge[]
	chargeIndex: number
	chargeCount: number
}>()

const emit = defineEmits<{
	refund: [charge: Labrinth.Billing.Internal.Charge]
	modify: [
		charge: Labrinth.Billing.Internal.Charge,
		subscription: Labrinth.Billing.Internal.UserSubscription,
	]
}>()

const formatPrice = useFormatPrice()
const formatDateTime = useFormatDateTime({
	timeStyle: 'short',
	dateStyle: 'long',
})
const formatDateTimeShort = useFormatDateTime({
	year: 'numeric',
	month: '2-digit',
	day: '2-digit',
	hour: 'numeric',
	minute: 'numeric',
})
const formatRelativeTime = useRelativeTime()
const t = useAdminChinese()

const isLatestCharge = computed(() => props.chargeIndex === props.chargeCount - 1)

const isRefunded = computed(() =>
	props.allCharges.some(
		(charge) => charge.type === 'refund' && charge.parent_charge_id === props.charge.id,
	),
)

const productMetadata = computed(
	() =>
		products.find((product) => product.prices.some((price) => price.id === props.charge.price_id))
			?.metadata,
)

const chargeStatuses = {
	open: {
		color: 'bg-blue',
	},
	processing: {
		color: 'bg-orange',
	},
	succeeded: {
		color: 'bg-green',
	},
	failed: {
		color: 'bg-red',
	},
	cancelled: {
		color: 'bg-red',
	},
	expiring: {
		color: 'bg-orange',
	},
}

function getStatusLabel(status: string) {
	const labels: Record<string, string> = {
		succeeded: t('billing.status-succeeded', '成功'),
		failed: t('billing.status-failed', '失败'),
		cancelled: t('billing.status-cancelled', '已取消'),
		processing: t('billing.status-processing', '处理中'),
		open: t('billing.status-open', '待处理'),
		expiring: t('billing.status-expiring', '即将到期'),
	}
	return labels[status] ?? status
}

function getChargeTypeLabel(type: string) {
	const labels: Record<string, string> = {
		refund: t('billing.refund', '退款'),
		subscription: t('billing.subscription', '订阅'),
		'one-time': t('billing.one-time-charge', '一次性扣款'),
		proration: t('billing.proration-charge', '按比例计费'),
	}
	return labels[type] ?? type
}
</script>

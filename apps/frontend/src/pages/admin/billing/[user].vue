<template>
	<NewModal ref="refundModal">
		<template #title>
			<span class="text-lg font-extrabold text-contrast">{{
				t('billing.refund-title', '退款')
			}}</span>
		</template>
		<div class="flex flex-col gap-3">
			<div class="flex flex-col gap-2">
				<label for="visibility" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">
						{{ t('billing.refund-type', '退款类型') }}
						<span class="text-brand-red">*</span>
					</span>
					<span>{{ t('billing.refund-type-description', '选择退款方式。') }}</span>
				</label>
				<DropdownSelect
					id="refund-type"
					v-model="refundType"
					:options="refundTypes"
					:display-name="(value) => refundTypeLabels[value] ?? value"
					:name="t('billing.refund-type', '退款类型')"
				/>
			</div>
			<div v-if="refundType === 'partial'" class="flex flex-col gap-2">
				<label for="amount" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">
						{{ t('billing.amount', '金额') }}
						<span class="text-brand-red">*</span>
					</span>
					<span>
						{{
							t(
								'billing.amount-description',
								'金额以美元美分计，例如退款 2 美元请输入 200。（净额：{net}）',
								{ net: selectedCharge?.net ?? '' },
							)
						}}
					</span>
				</label>
				<Input id="amount" v-model="refundAmount" type="number" autocomplete="off" />
			</div>
			<div class="flex flex-col gap-2">
				<label for="unprovision" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">
						{{ t('billing.unprovision', '取消服务') }}
						<span class="text-brand-red">*</span>
					</span>
					<span>{{ t('billing.unprovision-description', '退款时是否同时取消该订阅。') }}</span>
				</label>
				<Toggle id="unprovision" v-model="unprovision" />
			</div>
			<div class="flex gap-2">
				<Button type="colored" color="brand" :disabled="refunding" @click="refundCharge">
					<CheckIcon aria-hidden="true" />
					{{ t('billing.refund', '退款') }}
				</Button>
				<Button @click="refundModal.hide()">
					<XIcon aria-hidden="true" />
					{{ t('billing.cancel', '取消') }}
				</Button>
			</div>
		</div>
	</NewModal>
	<NewModal ref="modifyModal">
		<template #title>
			<span class="text-lg font-extrabold text-contrast">{{
				t('billing.modify-title', '修改扣款')
			}}</span>
		</template>
		<div class="flex flex-col gap-3">
			<div class="flex flex-col gap-2">
				<label for="cancel" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">
						{{ t('billing.cancel-server', '取消服务器') }}
						<span class="text-brand-red">*</span>
					</span>
					<span>
						{{
							t(
								'billing.cancel-server-description',
								'是否取消该订阅？选择“是”将取消订阅；选择“否”将{action}。',
								{
									action:
										selectedCharge?.status === 'open'
											? t('billing.keep-current', '保持当前状态')
											: t('billing.retry-charge', '重新尝试扣款'),
								},
							)
						}}
					</span>
				</label>
				<Toggle id="cancel" v-model="cancel" />
			</div>
			<div class="flex gap-2">
				<Button type="colored" color="brand" :disabled="modifying" @click="modifyCharge">
					<CheckIcon aria-hidden="true" />
					{{ t('billing.modify-charge', '修改扣款') }}
				</Button>
				<Button @click="modifyModal.hide()">
					<XIcon aria-hidden="true" />
					{{ t('billing.cancel', '取消') }}
				</Button>
			</div>
		</div>
	</NewModal>
	<NewModal ref="creditModal">
		<template #title>
			<span class="text-lg font-extrabold text-contrast">{{
				t('billing.credit-subscription', '订阅延期')
			}}</span>
		</template>
		<div class="flex flex-col gap-3">
			<div class="flex flex-col gap-2">
				<label for="days" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('billing.days-to-credit', '延期天数')
					}}</span>
					<span>{{ t('billing.days-to-credit-description', '输入要加到下次到期日的天数。') }}</span>
				</label>
				<Input id="days" v-model="creditDays" type="number" :min="1" autocomplete="off" />
			</div>
			<div class="flex flex-col gap-2">
				<label for="sendEmail" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('billing.send-email-to-user', '向用户发送邮件')
					}}</span>
					<span>{{ t('billing.send-email-description', '通过邮件告知用户延期天数。') }}</span>
				</label>
				<Toggle id="sendEmail" v-model="creditSendEmail" />
			</div>
			<div class="flex gap-2">
				<Button type="colored" color="brand" :disabled="crediting" @click="applyCredit">
					<CheckIcon aria-hidden="true" />
					{{ t('billing.apply-credit', '应用延期') }}
				</Button>
				<Button @click="creditModal.hide()">
					<XIcon aria-hidden="true" />
					{{ t('billing.cancel', '取消') }}
				</Button>
			</div>
		</div>
	</NewModal>
	<div>
		<div class="mb-4 flex items-center justify-between gap-4">
			<div class="flex items-center gap-2">
				<Avatar :src="user?.avatar_url" :alt="user?.username" size="32px" circle />
				<h2 class="m-0 text-2xl font-semibold">
					{{
						t('billing.user-subscriptions', '{username} 的订阅', { username: user?.username ?? '' })
					}}
				</h2>
			</div>
			<div class="flex items-center gap-2">
				<ButtonLink
					v-if="user && isAdmin(auth.user)"
					:to="{ path: '/settings/billing/charges', query: { user_id: user.id } }"
				>
					<ReceiptIcon aria-hidden="true" />
					{{ t('billing.view-user-billing', '查看用户账单') }}
				</ButtonLink>
				<ButtonLink :to="`/user/${user?.id}`">
					<UserIcon aria-hidden="true" />
					{{ t('billing.user-profile', '用户资料') }}
					<ExternalIcon class="h-4 w-4" />
				</ButtonLink>
			</div>
		</div>
		<div>
			<div v-for="subscription in subscriptionCharges" :key="subscription.id" class="card">
				<div class="mb-4 grid grid-cols-[1fr_auto]">
					<div>
						<span class="flex items-center gap-2 font-semibold text-contrast">
							<!-- TODO(backend): provide proper metadata for midas (MR+) subscriptions -->
							<template v-if="subscription.price_id === 'a6eRm92L'">
								<ModrinthPlusIcon class="h-7 w-min" />
							</template>
							<template v-else-if="subscription.metadata?.type === 'pyro'">
								<ModrinthServersIcon class="h-7 w-min" />
							</template>
							<template v-else-if="subscription.metadata?.type === 'medal'">
								<span>{{ t('billing.medal-trial-server', 'Medal 试用服务器') }}</span>
							</template>
							<template v-else>{{ t('billing.unknown-product', '未知产品') }}</template>
						</span>
						<div class="mb-4 mt-2 flex w-full items-center gap-1 text-sm text-secondary">
							{{ displayBillingValue(subscription.interval) }} ⋅
							{{ displayBillingValue(subscription.status) }} ⋅
							{{ formatDateTime(subscription.created) }} ({{
								formatRelativeTime(subscription.created)
							}})
						</div>
					</div>
					<div v-if="subscription.metadata?.id" class="flex flex-col items-end gap-2">
						<CopyCode :text="subscription.metadata.id" />
						<ButtonLink
							v-if="
								subscription.metadata?.type === 'pyro' || subscription.metadata?.type === 'medal'
							"
							:href="`/hosting/manage/${subscription.metadata.id}`"
							target="_blank"
							class="w-fit"
						>
							<ServerIcon /> {{ t('billing.server-panel', '服务器面板') }}
							<ExternalIcon class="h-4 w-4" />
						</ButtonLink>
						<Button @click="showCreditModal(subscription)">
							<CurrencyIcon />
							{{ t('billing.credit', '延期') }}
						</Button>
					</div>
				</div>
				<div class="flex flex-col gap-2">
					<AdminBillingChargeCard
						v-for="(charge, index) in subscription.charges"
						:key="charge.id"
						:charge="charge"
						:subscription="subscription"
						:all-charges="charges"
						:charge-index="index"
						:charge-count="subscription.charges.length"
						@refund="showRefundModal"
						@modify="showModifyModal"
					/>
				</div>
			</div>
		</div>
	</div>
</template>
<script setup lang="ts">
import { getApiErrorMessage } from '@modrinth/api-client'
import {
	CheckIcon,
	CurrencyIcon,
	ExternalIcon,
	ModrinthPlusIcon,
	ReceiptIcon,
	ServerIcon,
	UserIcon,
	XIcon,
} from '@modrinth/assets'
import {
	Avatar,
	Button,
	ButtonLink,
	CopyCode,
	DropdownSelect,
	injectModrinthClient,
	injectNotificationManager,
	Input,
	NewModal,
	Toggle,
	useFormatDateTime,
	useRelativeTime,
} from '@modrinth/ui'
import { capitalizeString, isAdmin } from '@modrinth/utils'
import { DEFAULT_CREDIT_EMAIL_MESSAGE } from '@modrinth/utils/utils.ts'
import { useQuery } from '@tanstack/vue-query'
import dayjs from 'dayjs'

import ModrinthServersIcon from '~/components/brand/ModrinthServersIcon.vue'
import AdminBillingChargeCard from '~/components/ui/admin/AdminBillingChargeCard.vue'
import { useAdminChinese } from '~/composables/admin-chinese'

const { addNotification } = injectNotificationManager()
const { labrinth } = injectModrinthClient()
const t = useAdminChinese()
const auth = await useAuth()
const formatDateTime = useFormatDateTime({
	timeStyle: 'short',
	dateStyle: 'long',
})

const formatRelativeTime = useRelativeTime()

const userId = useRouteId('user')
const refundTypeLabels: Record<string, string> = {
	full: '全额退款',
	partial: '部分退款',
	none: '不退款',
}

const {
	data: user,
	error: userError,
	suspense: userSuspense,
} = useQuery({
	queryKey: ['user', userId],
	queryFn: () => labrinth.users_v2.get(userId),
})

onServerPrefetch(userSuspense)

watch(userError, (error) => {
	if (error) {
		showError({
			fatal: true,
			statusCode: error.statusCode ?? error.status ?? 404,
			message: t('billing.user-not-found', '找不到该用户。'),
		})
	}
})

const { data: subscriptions } = useQuery({
	queryKey: computed(() => ['billing', 'subscriptions', user.value?.id]),
	queryFn: () => labrinth.billing_internal.getSubscriptions(user.value?.id),
	enabled: computed(() => !!user.value?.id),
	placeholderData: [],
})

const { data: charges, refetch: refreshCharges } = useQuery({
	queryKey: computed(() => ['billing', 'payments', user.value?.id]),
	queryFn: () => labrinth.billing_internal.getPayments(user.value?.id),
	enabled: computed(() => !!user.value?.id),
	placeholderData: [],
})

const subscriptionCharges = computed(() => {
	return subscriptions.value.map((subscription) => {
		return {
			...subscription,
			charges: charges.value
				.filter((charge) => charge.subscription_id === subscription.id)
				.slice()
				.sort((a, b) => dayjs(b.due).diff(dayjs(a.due))),
		}
	})
})

const refunding = ref(false)
const refundModal = ref()
const selectedCharge = ref(null)
const selectedSubscription = ref(null)
const refundType = ref('full')
const refundTypes = ref(['full', 'partial', 'none'])
const refundAmount = ref(0)
const unprovision = ref(true)

const modifying = ref(false)
const modifyModal = ref()
const cancel = ref(false)

const crediting = ref(false)
const creditModal = ref()
const creditDays = ref(7)
const creditSendEmail = ref(true)

function showRefundModal(charge) {
	selectedCharge.value = charge
	refundType.value = 'full'
	refundAmount.value = 0
	unprovision.value = true
	refundModal.value.show()
}

function showModifyModal(charge, subscription) {
	selectedCharge.value = charge
	selectedSubscription.value = subscription
	cancel.value = false
	modifyModal.value.show()
}

function showCreditModal(subscription) {
	selectedSubscription.value = subscription
	creditDays.value = 1
	creditSendEmail.value = true
	creditModal.value.show()
}

async function applyCredit() {
	crediting.value = true
	try {
		const daysParsed = Math.max(1, Math.floor(Number(creditDays.value) || 1))
		await labrinth.billing_internal.credit({
			subscription_ids: [selectedSubscription.value.id],
			days: daysParsed,
			send_email: creditSendEmail.value,
			message: DEFAULT_CREDIT_EMAIL_MESSAGE,
		})
		addNotification({
			title: t('billing.credit-applied', '订阅延期已生效'),
			text: t('billing.credit-applied-description', '订阅的到期日期已更新。'),
			type: 'success',
		})
		await refreshCharges()
		creditModal.value.hide()
	} catch (err) {
		addNotification({
			title: t('billing.credit-error', '应用延期失败'),
			text: getApiErrorMessage(err),
			type: 'error',
		})
	}
	crediting.value = false
}

async function refundCharge() {
	refunding.value = true
	try {
		const amountParsed = Math.max(0, Math.floor(Number(refundAmount.value) || 0))
		const payload =
			refundType.value === 'partial'
				? { type: 'partial', amount: amountParsed, unprovision: unprovision.value }
				: refundType.value === 'none'
					? { type: 'none', unprovision: unprovision.value }
					: { type: 'full', unprovision: unprovision.value }

		await labrinth.billing_internal.refundCharge(selectedCharge.value.id, payload)
		await refreshCharges()
		refundModal.value.hide()
	} catch (err) {
		addNotification({
			title: t('billing.refund-error', '退款失败'),
			text: getApiErrorMessage(err),
			type: 'error',
		})
	}
	refunding.value = false
}

async function modifyCharge() {
	modifying.value = true
	try {
		await labrinth.billing_internal.editSubscription(selectedSubscription.value.id, {
			cancelled: cancel.value,
		})
		addNotification({
			title: t('billing.modification-complete', '更改已完成'),
			text: t(
				'billing.modification-complete-description',
				'如果服务器当前已取消，系统可能需要最多 10 分钟才会再次尝试扣款。',
			),
			type: 'success',
		})
		await refreshCharges()
	} catch (err) {
		addNotification({
			title: t('billing.request-error', '发送请求失败'),
			text: getApiErrorMessage(err),
			type: 'error',
		})
	}
	modifying.value = false
}

function displayBillingValue(value) {
	const labels = {
		weekly: '每周',
		monthly: '每月',
		yearly: '每年',
		active: '有效',
		cancelled: '已取消',
		canceled: '已取消',
		past_due: '已逾期',
		trialing: '试用中',
	}
	return labels[value] ?? capitalizeString(value)
}
</script>

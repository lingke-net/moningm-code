<template>
	<NewModal ref="modal">
		<template #title>
			<span class="text-lg font-extrabold text-contrast">{{
				t('billing.batch-credit', '批量延期')
			}}</span>
		</template>
		<div class="flex w-[500px] max-w-[90vw] flex-col gap-6">
			<div class="flex flex-col gap-2">
				<label class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('billing.credit-target-type', '目标类型')
					}}</span>
					<span>{{ t('billing.credit-target-type-description', '选择要延期的服务器范围。') }}</span>
				</label>
				<Combobox
					v-model="mode"
					:options="modeOptions"
					:placeholder="t('billing.select-type', '选择类型')"
					class="max-w-[8rem]"
				/>
			</div>
			<div class="flex flex-col gap-2">
				<label for="days" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('billing.days-to-credit', '延期天数')
					}}</span>
				</label>
				<Input
					id="days"
					v-model="days"
					wrapper-class="w-32"
					type="number"
					:min="1"
					autocomplete="off"
				/>
			</div>

			<div v-if="mode === 'nodes'" class="flex flex-col gap-3">
				<div class="flex flex-col gap-2">
					<label for="node-input" class="flex flex-col gap-1">
						<span class="text-lg font-semibold text-contrast">{{
							t('billing.node-hostnames', '节点主机名')
						}}</span>
					</label>
					<div class="flex items-center gap-2">
						<Input id="node-input" v-model="nodeInput" wrapper-class="w-32" autocomplete="off" />
						<Button
							type="quiet"
							color="blue"
							class="shrink-0 !text-blue [&>svg]:!text-blue"
							@click="addNode"
						>
							<PlusIcon />
							{{ t('billing.add', '添加') }}
						</Button>
					</div>
					<div v-if="selectedNodes.length" class="mt-1 flex flex-wrap gap-2">
						<TagItem v-for="h in selectedNodes" :key="`node-${h}`" :action="() => removeNode(h)">
							<XIcon />
							{{ h }}
						</TagItem>
					</div>
				</div>
			</div>

			<div v-else class="flex flex-col gap-3">
				<div class="flex flex-col gap-2">
					<label for="region-select" class="flex flex-col gap-1">
						<span class="text-lg font-semibold text-contrast">{{
							t('billing.region', '区域')
						}}</span>
						<span>{{
							t('billing.region-credit-description', '此操作将为该区域内所有运行中的服务器延期。')
						}}</span>
					</label>
					<Combobox
						v-model="selectedRegion"
						:options="regions"
						:placeholder="t('billing.select-region', '选择区域')"
						class="max-w-[24rem]"
					/>
				</div>
			</div>

			<div class="between flex items-center gap-4">
				<label for="send-email-batch" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('billing.send-email', '发送邮件')
					}}</span>
				</label>
				<Toggle id="send-email-batch" v-model="sendEmail" />
			</div>

			<div v-if="sendEmail" class="flex flex-col gap-2">
				<label for="message-batch" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('billing.customize-email', '自定义邮件')
					}}</span>
					<span>
						{{
							t(
								'billing.customize-email-description',
								'除非发生了严重或特殊情况，否则请保留默认内容。',
							)
						}}
					</span>
				</label>
				<div
					class="text-muted flex flex-col gap-2 rounded-lg border border-surface-5 bg-button-bg p-4"
				>
					<span>Hi {user.name},</span>
					<Textarea id="message-batch" v-model="message" :rows="3" input-class="!bg-surface-3" />
					<span>
						To make up for it, we've added {{ days }} day{{ pluralize(days) }} to your Modrinth
						Servers subscription.
					</span>
					<span>
						Your next charge was scheduled for {credit.previous_due} and will now be on
						{credit.next_due}.
					</span>
				</div>
			</div>

			<div class="flex gap-2">
				<Button type="colored" color="brand" :disabled="applyDisabled" @click="apply">
					<CheckIcon aria-hidden="true" />
					{{ t('billing.apply-credits', '应用延期') }}
				</Button>
				<Button @click="modal?.hide?.()">
					<XIcon aria-hidden="true" />
					{{ t('billing.cancel', '取消') }}
				</Button>
			</div>
		</div>
	</NewModal>
</template>

<script setup lang="ts">
import { getApiErrorMessage } from '@modrinth/api-client'
import { CheckIcon, PlusIcon, XIcon } from '@modrinth/assets'
import {
	Button,
	Combobox,
	injectModrinthClient,
	injectNotificationManager,
	Input,
	NewModal,
	TagItem,
	Textarea,
	Toggle,
} from '@modrinth/ui'
import { DEFAULT_CREDIT_EMAIL_MESSAGE } from '@modrinth/utils/utils.ts'
import { computed, ref } from 'vue'

import { useBaseFetch } from '#imports'
import { useAdminChinese } from '~/composables/admin-chinese'

const { addNotification } = injectNotificationManager()
const client = injectModrinthClient()
const t = useAdminChinese()

const modal = ref<InstanceType<typeof NewModal>>()

const days = ref(1)
const sendEmail = ref(true)
const message = ref('')

const modeOptions = [
	{ value: 'nodes', label: '节点' },
	{ value: 'region', label: '区域' },
]
const mode = ref<string>('nodes')

const nodeInput = ref('')
const selectedNodes = ref<string[]>([])

type RegionOpt = { value: string; label: string }
const regions = ref<RegionOpt[]>([])
const selectedRegion = ref<string | null>(null)
const nodeHostnames = ref<string[]>([])

function show(event?: Event) {
	void ensureOverview()
	message.value = DEFAULT_CREDIT_EMAIL_MESSAGE
	modal.value?.show(event)
}

function hide() {
	modal.value?.hide()
}

function addNode() {
	const v = nodeInput.value.trim()
	if (!v) return
	if (!nodeHostnames.value.includes(v)) {
		addNotification({
			title: t('billing.unknown-node', '未知节点'),
			text: t('billing.unknown-node-description', '该主机名不存在。'),
			type: 'error',
		})
		return
	}
	if (!selectedNodes.value.includes(v)) selectedNodes.value.push(v)
	nodeInput.value = ''
}

function removeNode(v: string) {
	selectedNodes.value = selectedNodes.value.filter((x) => x !== v)
}

const applyDisabled = computed(() => {
	if (days.value < 1) return true
	if (mode.value === 'nodes') return selectedNodes.value.length === 0
	return !selectedRegion.value
})

async function ensureOverview() {
	if (regions.value.length || nodeHostnames.value.length) return
	try {
		const data = await client.archon.nodes_internal.overview()
		regions.value = data.regions.map((r) => ({
			value: r.key,
			label: `${r.display_name} (${r.key})`,
		}))
		nodeHostnames.value = data.node_hostnames
		if (!selectedRegion.value && regions.value.length) selectedRegion.value = regions.value[0].value
	} catch (err) {
		addNotification({
			title: t('billing.nodes-overview-error', '加载节点概览失败'),
			text: String(err),
			type: 'error',
		})
	}
}

async function apply() {
	try {
		const body =
			mode.value === 'nodes'
				? {
						nodes: selectedNodes.value.slice(),
						days: Math.max(1, Math.floor(days.value)),
						send_email: sendEmail.value,
						message: message.value?.trim() || DEFAULT_CREDIT_EMAIL_MESSAGE,
					}
				: {
						region: selectedRegion.value!,
						days: Math.max(1, Math.floor(days.value)),
						send_email: sendEmail.value,
						message: message.value?.trim() || DEFAULT_CREDIT_EMAIL_MESSAGE,
					}
		await useBaseFetch('billing/credit', {
			method: 'POST',
			body: JSON.stringify(body),
			internal: true,
		})
		addNotification({ title: t('billing.credits-applied', '延期已生效'), type: 'success' })
		modal.value?.hide()
		selectedNodes.value = []
		nodeInput.value = ''
		message.value = ''
	} catch (err: any) {
		addNotification({
			title: t('billing.credits-error', '应用延期失败'),
			text: getApiErrorMessage(err),
			type: 'error',
		})
	}
}

function pluralize(n: number): string {
	return n === 1 ? '' : 's'
}

defineExpose({
	show,
	hide,
})
</script>

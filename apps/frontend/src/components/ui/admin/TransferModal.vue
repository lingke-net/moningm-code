<template>
	<NewModal ref="modal">
		<template #title>
			<span class="text-lg font-extrabold text-contrast">{{
				t('transfer.schedule-title', '安排迁移')
			}}</span>
		</template>
		<div class="flex w-[550px] max-w-[90vw] flex-col gap-6">
			<div class="flex flex-col gap-2">
				<label class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('transfer.type', '迁移类型')
					}}</span>
					<span>{{ t('transfer.type-help', '选择迁移类型。') }}</span>
				</label>
				<Combobox
					v-model="mode"
					:options="modeOptions"
					:placeholder="t('transfer.select-type', '选择类型')"
					class="max-w-[10rem]"
				/>
			</div>

			<div v-if="mode === 'servers'" class="flex flex-col gap-2">
				<label for="server-ids" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">
						{{ t('transfer.server-ids', '服务器 ID') }}
						<span class="text-brand-red">*</span>
					</span>
					<span>{{ t('transfer.server-ids-help', '服务器 ID（每行一个，或用逗号分隔）。') }}</span>
				</label>
				<Textarea
					id="server-ids"
					v-model="serverIdsInput"
					:rows="4"
					input-class="bg-surface-3"
					placeholder="123e4569-e89b-12d3-a456-426614174005&#10;123e9569-e89b-12d3-a456-413678919876"
				/>
				<span v-if="parsedServerIds.length" class="text-sm text-secondary">
					{{
						t('transfer.servers-selected', '已选择 {count} 台服务器', {
							count: parsedServerIds.length,
						})
					}}
				</span>
			</div>

			<div v-else class="flex flex-col gap-4">
				<div class="flex flex-col gap-2">
					<label for="node-input" class="flex flex-col gap-1">
						<span class="text-lg font-semibold text-contrast">
							{{ t('transfer.node-hostnames', '节点主机名') }}
							<span class="text-brand-red">*</span>
						</span>
						<span>{{ t('transfer.node-help', '添加要迁移的节点（用逗号或空格分隔）。') }}</span>
					</label>
					<div class="flex items-center gap-2">
						<Input
							id="node-input"
							v-model="nodeInput"
							wrapper-class="w-64"
							autocomplete="off"
							placeholder="us-vin200, us-vin201"
							@keydown.enter.prevent="addNodes"
						/>
						<Button
							type="quiet"
							color="blue"
							class="shrink-0 !text-blue [&>svg]:!text-blue"
							@click="addNodes"
						>
							<PlusIcon />
							{{ t('transfer.add', '添加') }}
						</Button>
					</div>
					<div v-if="selectedNodes.length" class="mt-1 flex flex-wrap gap-2">
						<TagItem v-for="h in selectedNodes" :key="`node-${h}`" :action="() => removeNode(h)">
							<XIcon />
							{{ h }}
						</TagItem>
					</div>
				</div>
				<div class="flex flex-col gap-3">
					<label for="cordon-nodes" class="flex flex-col gap-1">
						<span class="text-lg font-semibold text-contrast">{{
							t('transfer.cordon-nodes', '立即隔离节点')
						}}</span>
						<span>
							{{ t('transfer.cordon-help', '从现在起，禁止在待迁移节点上新建服务器。')
							}}<br /><br />
							{{
								t(
									'transfer.cordon-note',
									'如果不启用此选项，直到计划迁移时间之前新建在这些节点上的服务器仍会一并迁移。',
								)
							}}
						</span>
					</label>
					<Toggle id="cordon-nodes" v-model="cordonNodes" />
				</div>
				<div class="flex flex-col gap-2">
					<label for="tag-nodes" class="flex flex-col gap-1">
						<span class="text-lg font-semibold text-contrast">{{
							t('transfer.tag-nodes', '为迁移节点添加标签')
						}}</span>
						<span>{{ t('transfer.tag-nodes-help', '可选：为迁移的节点添加标签。') }}</span>
					</label>
					<Input
						id="tag-nodes"
						v-model="tagNodes"
						wrapper-class="max-w-[12rem]"
						autocomplete="off"
					/>
				</div>
			</div>

			<div class="flex flex-col gap-2">
				<label for="region-select" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('transfer.region', '目标区域')
					}}</span>
					<span>{{ t('transfer.region-help', '选择服务器迁移后的目标区域。') }}</span>
				</label>
				<Combobox
					v-model="selectedRegion"
					:options="regions"
					:placeholder="t('transfer.select-region', '选择区域')"
					class="max-w-[24rem]"
				/>
			</div>

			<div class="flex flex-col gap-2">
				<label for="tag-input" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('transfer.node-tags', '节点标签')
					}}</span>
					<span>{{ t('transfer.node-tags-help', '可选：用于筛选节点的首选标签。') }}</span>
				</label>
				<div class="flex items-center gap-2">
					<Input
						id="tag-input"
						v-model="tagInput"
						wrapper-class="w-40"
						autocomplete="off"
						placeholder="ovh-gen4"
						@keydown.enter.prevent="addTag"
					/>
					<Button
						type="quiet"
						color="blue"
						class="shrink-0 !text-blue [&>svg]:!text-blue"
						@click="addTag"
					>
						<PlusIcon />
						Add
					</Button>
				</div>
				<div v-if="selectedTags.length" class="mt-1 flex flex-wrap gap-2">
					<TagItem v-for="t in selectedTags" :key="`tag-${t}`" :action="() => removeTag(t)">
						<XIcon />
						{{ t }}
					</TagItem>
				</div>
			</div>

			<div class="flex flex-col gap-2">
				<label class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">{{
						t('transfer.schedule', '迁移时间')
					}}</span>
				</label>
				<Chips
					v-model="scheduleOption"
					:items="scheduleOptions"
					:format-label="(item) => scheduleOptionLabels[item]"
					:capitalize="false"
				/>
				<DateInput
					v-if="scheduleOption === 'later'"
					v-model="scheduledDate"
					type="datetime-local"
					wrapper-class="mt-2 max-w-[16rem]"
					autocomplete="off"
				/>
			</div>

			<div class="flex flex-col gap-2">
				<label for="reason" class="flex flex-col gap-1">
					<span class="text-lg font-semibold text-contrast">
						{{ t('transfer.reason', '迁移原因') }}
						<span class="text-brand-red">*</span>
					</span>
					<span>{{ t('transfer.reason-help', '请填写此迁移批次的原因。') }}</span>
				</label>
				<Textarea
					id="reason"
					v-model="reason"
					:rows="2"
					input-class="bg-surface-3"
					:placeholder="t('transfer.reason-placeholder', '例如：计划进行节点维护')"
				/>
			</div>

			<div class="flex gap-2">
				<Button
					type="colored"
					color="brand"
					:disabled="submitDisabled || submitting"
					@click="submit"
				>
					<SendIcon aria-hidden="true" />
					{{
						submitting ? t('transfer.scheduling', '正在安排…') : t('transfer.submit', '安排迁移')
					}}
				</Button>
				<Button @click="modal?.hide?.()">
					<XIcon aria-hidden="true" />
					{{ t('transfer.cancel', '取消') }}
				</Button>
			</div>
		</div>
	</NewModal>
</template>

<script setup lang="ts">
import { getApiErrorMessage } from '@modrinth/api-client'
import { PlusIcon, SendIcon, XIcon } from '@modrinth/assets'
import {
	Button,
	Chips,
	Combobox,
	DateInput,
	injectModrinthClient,
	injectNotificationManager,
	Input,
	NewModal,
	TagItem,
	Textarea,
	Toggle,
} from '@modrinth/ui'
import dayjs from 'dayjs'
import { computed, ref } from 'vue'

import { useAdminChinese } from '~/composables/admin-chinese'

const emit = defineEmits<{
	success: []
}>()

const { addNotification } = injectNotificationManager()
const client = injectModrinthClient()
const t = useAdminChinese()

const modal = ref<InstanceType<typeof NewModal>>()

const modeOptions = [
	{ value: 'servers', label: t('transfer.servers', '服务器') },
	{ value: 'nodes', label: t('transfer.nodes', '节点') },
]
const mode = ref<string>('servers')

const serverIdsInput = ref('')
const parsedServerIds = computed(() => {
	const input = serverIdsInput.value.trim()
	if (!input) return []
	return input
		.split(/[\n,\s]+/)
		.map((s) => s.trim())
		.filter((s) => s.length > 0)
})

const nodeInput = ref('')
const selectedNodes = ref<string[]>([])
const cordonNodes = ref(true)
const tagNodes = ref('')

type RegionOpt = { value: string; label: string }
const regions = ref<RegionOpt[]>([])
const selectedRegion = ref<string | null>(null)
const nodeHostnames = ref<string[]>([])

const tagInput = ref('')
const selectedTags = ref<string[]>([])

const scheduleOptions: ('now' | 'later')[] = ['now', 'later']
const scheduleOptionLabels: Record<string, string> = {
	now: t('transfer.now', '立即'),
	later: t('transfer.later', '稍后安排'),
}
const scheduleOption = ref<'now' | 'later'>('now')
const scheduledDate = ref<string>('')

const reason = ref('')

const submitting = ref(false)

function show(event?: MouseEvent) {
	void ensureOverview()
	mode.value = 'servers'
	serverIdsInput.value = ''
	selectedNodes.value = []
	cordonNodes.value = true
	tagNodes.value = `migration${dayjs().format('YYYYMMDD')}`
	selectedTags.value = []
	tagInput.value = ''
	nodeInput.value = ''
	scheduleOption.value = 'now'
	scheduledDate.value = ''
	reason.value = ''
	modal.value?.show(event)
}

function hide() {
	modal.value?.hide()
}

function addNodes() {
	const input = nodeInput.value.trim()
	if (!input) return

	const nodes = input
		.split(/[,\s]+/)
		.map((s) => s.trim())
		.filter((s) => s.length > 0)

	const unknownNodes: string[] = []
	const addedNodes: string[] = []

	for (const v of nodes) {
		if (!nodeHostnames.value.includes(v)) {
			unknownNodes.push(v)
			continue
		}
		if (!selectedNodes.value.includes(v)) {
			selectedNodes.value.push(v)
			addedNodes.push(v)
		}
	}

	if (unknownNodes.length > 0) {
		addNotification({
			title: t('transfer.unknown-nodes', '未知节点（{count}）', { count: unknownNodes.length }),
			text: unknownNodes.join(', '),
			type: 'error',
		})
	}

	nodeInput.value = ''
}

function removeNode(v: string) {
	selectedNodes.value = selectedNodes.value.filter((x) => x !== v)
}

function addTag() {
	const v = tagInput.value.trim()
	if (!v) return
	if (!selectedTags.value.includes(v)) selectedTags.value.push(v)
	tagInput.value = ''
}

function removeTag(v: string) {
	selectedTags.value = selectedTags.value.filter((x) => x !== v)
}

const submitDisabled = computed(() => {
	if (!reason.value.trim()) return true
	if (mode.value === 'servers') {
		if (parsedServerIds.value.length === 0) return true
	} else {
		if (selectedNodes.value.length === 0) return true
	}
	if (scheduleOption.value === 'later' && !scheduledDate.value) return true
	return false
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
		if (!selectedRegion.value && regions.value.length) {
			selectedRegion.value = regions.value[0].value
		}
	} catch (err) {
		addNotification({
			title: t('transfer.load-nodes-error', '加载节点概览失败'),
			text: String(err),
			type: 'error',
		})
	}
}

async function submit() {
	if (submitDisabled.value || submitting.value) return

	submitting.value = true
	try {
		const scheduledAt =
			scheduleOption.value === 'now' ? undefined : dayjs(scheduledDate.value).toISOString()

		if (mode.value === 'servers') {
			await client.archon.transfers_internal.scheduleServers({
				server_ids: parsedServerIds.value,
				scheduled_at: scheduledAt,
				target_region: selectedRegion.value || undefined,
				node_tags: selectedTags.value.length > 0 ? selectedTags.value : undefined,
				reason: reason.value.trim(),
			})
		} else {
			await client.archon.transfers_internal.scheduleNodes({
				node_hostnames: selectedNodes.value.slice(),
				scheduled_at: scheduledAt,
				target_region: selectedRegion.value || undefined,
				node_tags: selectedTags.value.length > 0 ? selectedTags.value : undefined,
				reason: reason.value.trim(),
				cordon_nodes: cordonNodes.value,
				tag_nodes: tagNodes.value.trim() || undefined,
			})
		}

		addNotification({ title: t('transfer.scheduled', '迁移已安排'), type: 'success' })
		emit('success')
		modal.value?.hide()
	} catch (err: any) {
		addNotification({
			title: t('transfer.schedule-error', '安排迁移失败'),
			text: getApiErrorMessage(err),
			type: 'error',
		})
	} finally {
		submitting.value = false
	}
}

defineExpose({
	show,
	hide,
})
</script>

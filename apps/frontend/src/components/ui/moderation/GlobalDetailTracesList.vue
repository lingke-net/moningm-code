<template>
	<div>
		<form class="flex flex-col gap-2 sm:flex-row sm:items-center" @submit.prevent="executeSearch">
			<Input
				v-model="query"
				:icon="SearchIcon"
				type="text"
				autocomplete="off"
				:placeholder="t('search-global-trace-keys', '搜索全局追踪键……')"
				clearable
				size="medium"
				wrapper-class="min-w-0 flex-1"
			/>
			<Button type="colored" color="brand" size="lg" native-type="submit" :disabled="isLoading">
				<SearchIcon aria-hidden="true" />
				{{ t('search', '搜索') }}
			</Button>
		</form>

		<div
			v-if="!isLoading && !loadError && total > 0"
			class="mt-4 flex flex-wrap items-center justify-between gap-3"
		>
			<p class="m-0">
				{{
					t('trace-range', '正在显示第 {start}–{end} 条，共 {total} 条', {
						start: pageStart.toLocaleString('zh-CN'),
						end: pageEnd.toLocaleString('zh-CN'),
						total: total.toLocaleString('zh-CN'),
					})
				}}
			</p>
			<Pagination :page="currentPage" :count="pageCount" @switch-page="switchPage" />
		</div>

		<EmptyState
			v-if="isLoading"
			type="no-search-result"
			:heading="t('loading-traces', '正在加载全局详情追踪……')"
		/>
		<EmptyState
			v-else-if="loadError"
			type="no-search-result"
			:heading="t('load-traces-error', '无法加载全局详情追踪')"
		/>
		<div v-else-if="traces.length > 0" class="mt-4 flex flex-col gap-3">
			<article
				v-for="trace in traces"
				:key="trace.detail_key"
				class="universal-card flex flex-col gap-3"
			>
				<div class="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
					<div class="min-w-0">
						<div class="flex min-w-0 flex-wrap items-center gap-2">
							<HashIcon class="shrink-0 text-secondary" aria-hidden="true" />
							<h2 class="m-0 min-w-0 text-lg font-semibold text-contrast">
								{{ t('trace', '追踪') }}
								<span class="break-all font-mono text-base">{{ trace.detail_key }}</span>
							</h2>
							<span
								v-if="getLatestLocalTrace(trace)"
								class="rounded-full border border-solid px-2.5 py-1 text-sm font-medium capitalize"
								:class="getSeverityBadgeColor(getLatestLocalTrace(trace)?.severity)"
							>
								{{ severityLabel(getLatestLocalTrace(trace)?.severity) }}
							</span>
						</div>
						<div v-if="getLatestLocalTrace(trace)" class="mt-1 flex flex-wrap gap-x-3 text-sm">
							<p class="m-0 break-all text-secondary">
								<span class="font-semibold text-contrast">{{ t('issue', '问题类型') }}</span>
								{{ getLatestLocalTrace(trace)?.issue_type }}
							</p>
							<p class="m-0 break-all text-secondary">
								<span class="font-semibold text-contrast">{{ t('path', '路径') }}</span>
								<IssueDetailPath :segments="[getLatestLocalTrace(trace)?.file_path]" />
							</p>
						</div>
					</div>
					<div class="flex shrink-0 flex-nowrap items-center gap-2">
						<Badge :type="verdictLabel(trace.verdict)" :color="verdictColor(trace.verdict)" />
						<Button
							type="colored"
							color="red"
							:disabled="removingTraceKeys.has(trace.detail_key)"
							@click="removeGlobalTrace(trace)"
						>
							<TrashIcon aria-hidden="true" />
							{{ t('remove', '移除') }}
						</Button>
					</div>
				</div>

				<div v-if="getPreviewLocalTraces(trace).length > 0" class="flex flex-col gap-2">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<p class="m-0 text-sm text-secondary">
							{{
								t('trace-preview-range', '显示 {shown} / {total} 条本地追踪', {
									shown: getPreviewLocalTraces(trace).length.toLocaleString('zh-CN'),
									total: getVisibleLocalTraceTotal(trace).toLocaleString('zh-CN'),
								})
							}}
						</p>
						<ButtonLink
							v-if="getVisibleLocalTraceTotal(trace) > getPreviewLocalTraces(trace).length"
							:to="getGlobalTraceLink(trace)"
						>
							<ListIcon aria-hidden="true" />
							{{ t('view-all', '查看全部') }}
						</ButtonLink>
					</div>
					<GlobalDetailLocalTraceCard
						v-for="localTrace in getPreviewLocalTraces(trace)"
						:key="localTrace.detail_id"
						:trace="localTrace"
					/>
				</div>
				<EmptyState
					v-else
					type="no-search-result"
					:heading="t('no-local-traces-match', '没有与此键匹配的本地追踪')"
				/>
			</article>
		</div>
		<EmptyState
			v-else
			type="no-search-result"
			:heading="t('no-global-traces', '未找到全局详情追踪')"
		/>

		<div v-if="!isLoading && !loadError && total > 0" class="mt-4 flex justify-end">
			<Pagination :page="currentPage" :count="pageCount" @switch-page="switchPage" />
		</div>
	</div>
</template>

<script setup lang="ts">
import type { Labrinth } from '@modrinth/api-client'
import { HashIcon, ListIcon, SearchIcon, TrashIcon } from '@modrinth/assets'
import {
	Badge,
	Button,
	ButtonLink,
	EmptyState,
	injectModrinthClient,
	injectNotificationManager,
	Input,
	Pagination,
} from '@modrinth/ui'

import GlobalDetailLocalTraceCard from '~/components/ui/moderation/GlobalDetailLocalTraceCard.vue'
import IssueDetailPath from '~/components/ui/moderation/IssueDetailPath.vue'
import { useModerationChinese } from '~/composables/moderation-chinese'

const t = useModerationChinese()
const client = injectModrinthClient()
const { addNotification } = injectNotificationManager()
const query = ref('')
const activeQuery = ref<string | null>(null)
const isLoading = ref(false)
const loadError = ref(false)
const currentPage = ref(1)
const itemsPerPage = 20
const localTracePreviewLimit = 3
const total = ref(0)
const traces = ref<Labrinth.TechReview.Internal.GlobalIssueDetail[]>([])
const removingTraceKeys = reactive<Set<string>>(new Set())

const pageCount = computed(() => Math.max(Math.ceil(total.value / itemsPerPage), 1))
const pageStart = computed(() =>
	total.value === 0 ? 0 : (currentPage.value - 1) * itemsPerPage + 1,
)
const pageEnd = computed(() => Math.min(currentPage.value * itemsPerPage, total.value))

function getPreviewLocalTraces(trace: Labrinth.TechReview.Internal.GlobalIssueDetail) {
	return trace.local_traces.slice(0, localTracePreviewLimit)
}

function getLatestLocalTrace(trace: Labrinth.TechReview.Internal.GlobalIssueDetail) {
	return trace.local_traces.at(-1)
}

function severityLabel(severity: Labrinth.TechReview.Internal.DelphiSeverity | undefined) {
	if (!severity) return ''
	const labels: Record<Labrinth.TechReview.Internal.DelphiSeverity, string> = {
		hidden: t('severity-hidden', '隐藏'),
		low: t('severity-low', '低'),
		medium: t('severity-medium', '中'),
		high: t('severity-high', '高'),
		severe: t('severity-severe', '严重'),
		malware: t('severity-malware', '恶意软件'),
	}
	return labels[severity]
}

function verdictLabel(verdict: Labrinth.TechReview.Internal.DelphiReportIssueStatus) {
	switch (verdict) {
		case 'safe':
			return t('safe-verdict', '安全')
		case 'unsafe':
			return t('unsafe-verdict', '不安全')
		case 'pending':
			return t('pending-verdict', '待处理')
	}
}

function verdictColor(verdict: Labrinth.TechReview.Internal.DelphiReportIssueStatus) {
	switch (verdict) {
		case 'safe':
			return 'green'
		case 'unsafe':
			return 'red'
		case 'pending':
			return 'orange'
	}
}

function getSeverityBadgeColor(
	severity: Labrinth.TechReview.Internal.DelphiSeverity | undefined,
): string {
	switch (severity) {
		case 'malware':
		case 'severe':
			return 'border-red/60 bg-highlight-red text-red'
		case 'high':
			return 'border-orange/60 bg-highlight-orange text-orange'
		case 'medium':
			return 'border-green/60 bg-highlight-green text-green'
		case 'hidden':
			return 'border-divider bg-surface-2 text-secondary'
		case 'low':
		default:
			return 'border-blue/60 bg-highlight-blue text-blue'
	}
}

function getVisibleLocalTraceTotal(trace: Labrinth.TechReview.Internal.GlobalIssueDetail) {
	return Math.max(trace.local_trace_count, trace.local_traces.length)
}

function getGlobalTraceLink(trace: Labrinth.TechReview.Internal.GlobalIssueDetail) {
	return `/moderation/global-traces/${encodeURIComponent(trace.detail_key)}`
}

async function loadTraces() {
	isLoading.value = true
	loadError.value = false

	try {
		const response = await client.labrinth.tech_review_internal.searchGlobalIssueDetails({
			query: activeQuery.value,
			limit: itemsPerPage,
			page: currentPage.value - 1,
		})

		traces.value = response.traces
		total.value = response.total
	} catch (error) {
		console.error('Failed to load global detail traces', error)
		traces.value = []
		total.value = 0
		loadError.value = true
	} finally {
		isLoading.value = false
	}
}

async function executeSearch() {
	activeQuery.value = query.value.trim() || null
	currentPage.value = 1
	await loadTraces()
}

async function switchPage(page: number) {
	currentPage.value = page
	await loadTraces()
}

async function removeGlobalTrace(trace: Labrinth.TechReview.Internal.GlobalIssueDetail) {
	if (removingTraceKeys.has(trace.detail_key)) return

	removingTraceKeys.add(trace.detail_key)
	try {
		await client.labrinth.tech_review_internal.updateGlobalIssueDetails([
			{ detail_key: trace.detail_key, verdict: 'pending' },
		])

		addNotification({
			type: 'success',
			title: t('global-trace-removed', '已移除全局追踪'),
			text: t('global-verdict-removed', '此追踪键的全局判定已移除。'),
		})

		if (traces.value.length === 1 && currentPage.value > 1) {
			currentPage.value--
		}

		await loadTraces()
	} catch (error) {
		console.error('Failed to remove global trace', error)
		addNotification({
			type: 'error',
			title: t('remove-global-trace-error', '移除全局追踪失败'),
			text: t('remove-global-verdict-error', '移除全局追踪判定时发生错误。'),
		})
	} finally {
		removingTraceKeys.delete(trace.detail_key)
	}
}

onMounted(loadTraces)
</script>

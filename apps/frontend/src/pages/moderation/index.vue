<template>
	<div class="flex flex-col gap-4">
		<ModerationQueueToolbar
			v-model="query"
			:page="currentPage"
			:total-pages="totalPages"
			:loading="pending"
			@search="goToPage(1)"
			@switch-page="goToPage"
		>
			<template #actions>
				<Combobox
					v-model="currentFilterType"
					class="!w-full flex-grow sm:!w-[280px] sm:flex-grow-0 lg:!w-[280px]"
					trigger-type="base"
					trigger-size="lg"
					:options="filterTypes"
					:placeholder="t('filter-by', '筛选条件')"
					@select="goToPage(1)"
				>
					<template #selected>
						<span class="flex flex-row gap-2 align-middle font-semibold">
							<ListFilterIcon class="size-5 flex-shrink-0 text-secondary" />
							<ModerationFilterCount
								:label="filterTypeLabel(currentFilterType)"
								:count="totalProjects"
								:loading="pending"
							/>
						</span>
					</template>
				</Combobox>

				<Combobox
					v-model="currentSortType"
					class="!w-full flex-grow sm:!w-[240px] sm:flex-grow-0"
					trigger-type="base"
					trigger-size="lg"
					:options="sortTypes"
					:placeholder="t('sort-by', '排序方式')"
					@select="goToPage(1)"
				>
					<template #selected>
						<span class="flex flex-row gap-2 align-middle font-semibold">
							<SortAscIcon
								v-if="
									['Oldest', 'First submitted', 'Least external deps'].includes(currentSortType)
								"
								class="size-5 flex-shrink-0 text-secondary"
							/>
							<SortDescIcon v-else class="size-5 flex-shrink-0 text-secondary" />
							<span class="truncate text-contrast">{{ sortTypeLabel(currentSortType) }}</span>
						</span>
					</template>
				</Combobox>

				<Combobox
					v-model="itemsPerPage"
					class="!w-full flex-grow sm:!w-[160px] sm:flex-grow-0 lg:!w-[140px]"
					trigger-type="base"
					trigger-size="lg"
					:options="itemsPerPageOptions"
					:placeholder="t('items-per-page', '每页条数')"
					@select="goToPage(1)"
				>
					<template #selected>
						<span class="flex flex-row gap-2 align-middle font-semibold">
							<span class="truncate text-contrast">{{
								t('items-count', '{count} 条', { count: itemsPerPage })
							}}</span>
						</span>
					</template>
				</Combobox>

				<Button
					type="outlined"
					class="flex !h-[40px] w-full items-center justify-center gap-2 sm:w-auto"
					@click="openModerateByIdsModal"
				>
					<ListFilterIcon class="flex-shrink-0" />
					{{ t('moderate-by-ids', '按 ID 审核') }}
				</Button>

				<Button
					type="colored"
					color="orange"
					size="lg"
					class="w-full sm:w-auto"
					:disabled="pending || paginatedProjects?.length === 0"
					@click="moderateAllInFilter()"
				>
					<ScaleIcon />
					<span class="hidden sm:inline">{{ t('moderate', '开始审核') }}</span>
					<span class="sm:hidden">{{ t('moderate', '开始审核') }}</span>
				</Button>
			</template>
			<template #meta>
				<div v-if="totalProjects > 0">
					{{
						t('showing-project-range', '正在显示 {start}–{end} 条，共 {total} 条{type}', {
							start: formatNumber(pageStart),
							end: formatNumber(pageEnd),
							total: formatNumber(totalProjects),
							type:
								currentFilterType === DEFAULT_FILTER_TYPE
									? '项目'
									: filterTypeLabel(currentFilterType),
						})
					}}
				</div>
				<div class="flex items-center gap-2 text-sm font-semibold text-secondary">
					<Toggle id="moderation-exclude-technical-review" v-model="excludeTechnicalReview" small />
					<label class="cursor-pointer" for="moderation-exclude-technical-review">
						{{ t('exclude-technical-review', '排除技术审核项目') }}
					</label>
				</div>
			</template>
		</ModerationQueueToolbar>

		<ConfettiExplosion v-if="visible" />
		<QueueSummaryModal
			ref="queueSummaryModal"
			:completed-ids="moderationQueue.currentQueue.completed"
			:skipped-ids="moderationQueue.currentQueue.skipped"
			@review-skipped="reviewSkippedQueue"
		/>
		<ModerateByIdsModal
			ref="moderateByIdsModal"
			:skip-processed-ids="
				!modSettings.get(moderationSettings.General.IncludeNonProcessingProjects)
			"
			@apply="startModeratingByIds"
		/>

		<ModerationQueueSkeleton v-if="pending" />
		<EmptyState
			v-else-if="loadError"
			type="no-tasks"
			:heading="t('load-failed', '项目加载失败')"
			:description="loadErrorMessage"
		/>
		<EmptyState
			v-else-if="paginatedProjects.length === 0"
			:type="!!query ? 'no-search-result' : 'no-tasks'"
			:heading="emptyStateHeading"
			:description="emptyStateDescription"
		/>
		<div v-else class="flex flex-col gap-3">
			<ModerationQueueCard
				v-for="item in paginatedProjects"
				:key="item.project.id"
				:queue-entry="item"
				:show-external-dependencies="currentFilterType === MODPACK_FILTER_TYPE"
				@start-from-project="startFromProject"
			/>
		</div>

		<div v-if="totalPages > 1" class="flex justify-end">
			<Pagination :page="currentPage" :count="totalPages" @switch-page="goToPage" />
		</div>
	</div>
</template>
<script setup lang="ts">
import type { Labrinth } from '@modrinth/api-client'
import { ListFilterIcon, ScaleIcon, SortAscIcon, SortDescIcon } from '@modrinth/assets'
import { moderationSettings } from '@modrinth/moderation'
import { Button } from '@modrinth/ui'
import {
	Combobox,
	type ComboboxOption,
	EmptyState,
	injectLoadingState,
	injectModrinthClient,
	injectNotificationManager,
	Pagination,
	Toggle,
	useFormatNumber,
} from '@modrinth/ui'
import { useQuery } from '@tanstack/vue-query'
import ConfettiExplosion from 'vue-confetti-explosion'
import type { LocationQueryValue } from 'vue-router'

import ModerateByIdsModal from '~/components/ui/moderation/ModerateByIdsModal.vue'
import ModerationFilterCount from '~/components/ui/moderation/ModerationFilterCount.vue'
import ModerationQueueCard from '~/components/ui/moderation/ModerationQueueCard.vue'
import ModerationQueueSkeleton from '~/components/ui/moderation/ModerationQueueSkeleton.vue'
import ModerationQueueToolbar from '~/components/ui/moderation/ModerationQueueToolbar.vue'
import QueueSummaryModal from '~/components/ui/moderation/QueueSummaryModal.vue'
import { useModerationChinese } from '~/composables/moderation-chinese'
import { toModerationProjects } from '~/helpers/moderation.ts'
import { useModerationQueue } from '~/services/moderation/queue.ts'
import { findNextEligibleQueueProject } from '~/services/moderation/queue-eligibility.ts'

const t = useModerationChinese()

useHead({ title: t('projects-queue-title', '项目审核队列 - Moningm') })
const notificationManager = injectNotificationManager()
const { addNotification } = notificationManager
const formatNumber = useFormatNumber()
const moderationQueue = useModerationQueue()
const modSettings = useModerationSettings()
const route = useRoute()
const router = useRouter()
const client = injectModrinthClient()
const loadingState = injectLoadingState()

const queueSummaryModal = ref()
const moderateByIdsModal = ref<InstanceType<typeof ModerateByIdsModal>>()

const visible = ref(false)
if (import.meta.client && history && history.state && history.state.confetti) {
	setTimeout(async () => {
		history.state.confetti = false
		visible.value = true
		await nextTick()
		setTimeout(() => {
			visible.value = false
		}, 5000)
	}, 1000)
}

if (import.meta.client && history && history.state && history.state.queueSummary) {
	setTimeout(async () => {
		history.state.queueSummary = false
		await nextTick()
		queueSummaryModal.value?.show()
	}, 1000)
}

const query = ref(route.query.q?.toString() || '')
const excludeTechnicalReview = ref(false)

watch(
	query,
	(newQuery) => {
		const currentQuery = { ...route.query }
		if (newQuery) {
			currentQuery.q = newQuery
		} else {
			delete currentQuery.q
		}

		router.replace({
			path: route.path,
			query: currentQuery,
		})
	},
	{ immediate: false },
)

watch(
	() => route.query.q,
	(newQueryParam) => {
		const newValue = newQueryParam?.toString() || ''
		if (query.value !== newValue) {
			query.value = newValue
		}
	},
)

const filterTypes: ComboboxOption<string>[] = [
	{ value: 'All projects', label: t('filter-all-projects', '全部项目') },
	{ value: 'Modpacks', label: t('filter-modpacks', '整合包') },
	{ value: 'Mods', label: t('filter-mods', '模组') },
	{ value: 'Resource Packs', label: t('filter-resource-packs', '资源包') },
	{ value: 'Data Packs', label: t('filter-data-packs', '数据包') },
	{ value: 'Plugins', label: t('filter-plugins', '插件') },
	{ value: 'Shaders', label: t('filter-shaders', '光影') },
	{ value: 'Servers', label: t('filter-servers', '服务器') },
	{ value: 'Fucked up', label: t('filter-other-projects', '其他类型') },
]
const filterTypeValues = filterTypes.map((option) => option.value)
const DEFAULT_FILTER_TYPE = filterTypeValues[0]

const MODPACK_FILTER_TYPE = 'Modpacks'

const baseSortTypes: ComboboxOption<string>[] = [
	{ value: 'Oldest', label: t('sort-oldest', '最早提交') },
	{ value: 'Newest', label: t('sort-newest', '最新提交') },
	{ value: 'First submitted', label: t('sort-first-submitted', '首次提交时间') },
]
const modpackSortTypes: ComboboxOption<string>[] = [
	{ value: 'Most external deps', label: t('sort-most-external-dependencies', '外部依赖最多') },
	{ value: 'Least external deps', label: t('sort-least-external-dependencies', '外部依赖最少') },
]
const DEFAULT_SORT_TYPE = baseSortTypes[0].value
const modpackSortTypeValues = modpackSortTypes.map((option) => option.value)

const sortTypes = computed(() => {
	if (currentFilterType.value === MODPACK_FILTER_TYPE) {
		return [...baseSortTypes, ...modpackSortTypes]
	}
	return baseSortTypes
})

function filterTypeLabel(value: string) {
	return filterTypes.find((option) => option.value === value)?.label ?? value
}

function sortTypeLabel(value: string) {
	return (
		[...baseSortTypes, ...modpackSortTypes].find((option) => option.value === value)?.label ?? value
	)
}

const itemsPerPageOptions: ComboboxOption<number>[] = [
	{ value: 20, label: '20' },
	{ value: 40, label: '40' },
	{ value: 60, label: '60' },
	{ value: 80, label: '80' },
	{ value: 100, label: '100' },
	{ value: 200, label: '200' },
]
const itemsPerPageValues = itemsPerPageOptions.map((option) => option.value)
const DEFAULT_ITEMS_PER_PAGE = 40

function parseFilterTypeFromQuery(value: LocationQueryValue | LocationQueryValue[]): string {
	const query = queryAsStringOrEmpty(value)
	return filterTypeValues.includes(query) ? query : DEFAULT_FILTER_TYPE
}

function parseSortTypeFromQuery(
	value: LocationQueryValue | LocationQueryValue[],
	filterType: string,
): string {
	const query = queryAsStringOrEmpty(value)
	const validValues = [
		...baseSortTypes.map((option) => option.value),
		...(filterType === MODPACK_FILTER_TYPE ? modpackSortTypeValues : []),
	]
	return validValues.includes(query) ? query : DEFAULT_SORT_TYPE
}

const currentFilterType = ref(parseFilterTypeFromQuery(route.query.filter))
const currentSortType = ref(parseSortTypeFromQuery(route.query.sort, currentFilterType.value))

watch(
	currentFilterType,
	(newFilter) => {
		if (
			newFilter !== MODPACK_FILTER_TYPE &&
			modpackSortTypeValues.includes(currentSortType.value)
		) {
			currentSortType.value = DEFAULT_SORT_TYPE
		}

		const currentQuery = { ...route.query }
		if (newFilter && newFilter !== DEFAULT_FILTER_TYPE) {
			currentQuery.filter = newFilter
		} else {
			delete currentQuery.filter
		}

		router.replace({
			path: route.path,
			query: currentQuery,
		})
	},
	{ immediate: false },
)

watch(
	() => route.query.filter,
	(newFilterParam) => {
		const newValue = parseFilterTypeFromQuery(newFilterParam)
		if (currentFilterType.value !== newValue) {
			currentFilterType.value = newValue
		}
	},
)

watch(
	currentSortType,
	(newSort) => {
		const currentQuery = { ...route.query }
		if (newSort && newSort !== DEFAULT_SORT_TYPE) {
			currentQuery.sort = newSort
		} else {
			delete currentQuery.sort
		}

		router.replace({
			path: route.path,
			query: currentQuery,
		})
	},
	{ immediate: false },
)

watch(
	() => route.query.sort,
	(newSortParam) => {
		const newValue = parseSortTypeFromQuery(newSortParam, currentFilterType.value)
		if (currentSortType.value !== newValue) {
			currentSortType.value = newValue
		}
	},
)

const itemsPerPageCookie = useCookie<number>('moderation-items-per-page', {
	default: () => DEFAULT_ITEMS_PER_PAGE,
	maxAge: 60 * 60 * 24 * 365,
	sameSite: 'lax',
	path: '/',
})

const itemsPerPage = computed({
	get() {
		const value = Number(itemsPerPageCookie.value)
		return itemsPerPageValues.includes(value) ? value : DEFAULT_ITEMS_PER_PAGE
	},
	set(value: number) {
		itemsPerPageCookie.value = value
	},
})

const currentPage = ref(1)

function toApiProjectType(label: string): string | undefined {
	switch (label) {
		case 'Modpacks':
			return 'modpack'
		case 'Mods':
			return 'mod'
		case 'Resource Packs':
			return 'resourcepack'
		case 'Data Packs':
			return 'datapack'
		case 'Plugins':
			return 'plugin'
		case 'Shaders':
			return 'shader'
		case 'Servers':
			return 'minecraft_java_server'
		case 'Fucked up':
			return 'none'
		default:
			return undefined
	}
}

function toApiSort(label: string): Labrinth.Moderation.Internal.ProjectsSort {
	switch (label) {
		case 'Newest':
			return 'newest'
		case 'First submitted':
			return 'oldest_initial'
		case 'Most external deps':
			return 'most_external_deps'
		case 'Least external deps':
			return 'least_external_deps'
		default:
			return 'oldest'
	}
}

const moderationProjectsRequest = computed<Labrinth.Moderation.Internal.ProjectsRequest>(() => ({
	count: itemsPerPage.value,
	offset: (currentPage.value - 1) * itemsPerPage.value,
	exclude_technical_review: excludeTechnicalReview.value,
	query: query.value || undefined,
	project_type: toApiProjectType(currentFilterType.value),
	sort: toApiSort(currentSortType.value),
}))

const moderationProjectsQueryKey = computed(
	() => ['moderation-projects', moderationProjectsRequest.value] as const,
)

const {
	data: standardProjectsResponse,
	isPending: standardProjectsPending,
	isPlaceholderData: standardProjectsPlaceholder,
	error: standardProjectsError,
} = useQuery({
	queryKey: moderationProjectsQueryKey,
	queryFn: ({ queryKey }) => client.labrinth.moderation_internal.getProjects(queryKey[1]),
	placeholderData: (previousData) => previousData,
})
const moderationProjectsResponse = computed(() => standardProjectsResponse.value)
const pending = computed(() => standardProjectsPending.value || standardProjectsPlaceholder.value)
const loadError = computed(() => standardProjectsError.value)
const loadErrorMessage = computed(
	() => loadError.value?.message ?? t('load-queue-unknown-error', '加载审核队列时发生未知错误。'),
)
const totalProjects = computed(() => moderationProjectsResponse.value?.total ?? 0)
const totalPages = computed(() => Math.ceil(totalProjects.value / itemsPerPage.value))
const filteredProjects = computed(() =>
	toModerationProjects(moderationProjectsResponse.value?.projects ?? []),
)
const paginatedProjects = computed(() => filteredProjects.value)
const pageStart = computed(() =>
	totalProjects.value === 0 ? 0 : (currentPage.value - 1) * itemsPerPage.value + 1,
)
const pageEnd = computed(() =>
	Math.min(
		(currentPage.value - 1) * itemsPerPage.value + paginatedProjects.value.length,
		totalProjects.value,
	),
)

watch(totalPages, (pages) => {
	if (pages === 0 && currentPage.value !== 1) {
		currentPage.value = 1
		return
	}

	if (pages > 0 && currentPage.value > pages) {
		currentPage.value = pages
	}
})

watch(excludeTechnicalReview, () => {
	goToPage(1)
})

const emptyStateHeading = computed(() => {
	if (query.value) {
		return t('empty-search-heading', '没有找到匹配结果……')
	}
	if (currentFilterType.value !== DEFAULT_FILTER_TYPE) {
		return t('empty-filter-heading', '这里已经处理完了！')
	}
	return t('empty-queue-heading', '队列为空！')
})

const emptyStateDescription = computed(() => {
	if (query.value) {
		return t('empty-search-description', '请检查搜索关键词是否正确。')
	}
	if (currentFilterType.value !== DEFAULT_FILTER_TYPE) {
		return t('empty-filter-description', '队列中没有{type}。', {
			type: filterTypeLabel(currentFilterType.value),
		})
	}
	return t('empty-queue-description', '队列当前没有待审核项目。')
})

function goToPage(page: number) {
	currentPage.value = page
}

function openModerateByIdsModal() {
	moderateByIdsModal.value?.show()
}

async function findFirstEligibleProject(): Promise<string | null> {
	const candidateIds = [...moderationQueue.currentQueue.items]
	if (candidateIds.length === 0) return null

	const next = await findNextEligibleQueueProject(client, moderationQueue, candidateIds)

	if (!next) {
		await Promise.all(candidateIds.map((id) => moderationQueue.excludeProject(id)))
		return null
	}

	await Promise.all(next.excluded.map((id) => moderationQueue.excludeProject(id)))
	return next.project
}

async function navigateToModerationProject(projectId: string) {
	await navigateTo({
		path: '/moderation/project-review',
		query: { project: projectId },
	})
}

async function startModeratingByIds(projectIds: string[], skipProcessedIds: boolean) {
	const token = loadingState.begin()
	try {
		await moderationQueue.setQueue(projectIds, skipProcessedIds)

		const targetProjectId = await findFirstEligibleProject()

		if (!targetProjectId) {
			addNotification({
				title: t('no-projects-available', '没有可审核的项目'),
				text: t('ids-not-awaiting-review', '所提供的项目均未等待审核，或当前不可审核。'),
				type: 'warning',
			})
			return
		}

		await navigateToModerationProject(targetProjectId)
	} finally {
		loadingState.end(token)
	}
}

async function getFilteredProjectIds(): Promise<string[]> {
	const response = await client.labrinth.moderation_internal.getProjectIds({
		exclude_technical_review: excludeTechnicalReview.value,
		query: query.value || undefined,
		project_type: toApiProjectType(currentFilterType.value),
		sort: toApiSort(currentSortType.value),
	})

	return response.ids
}

async function moderateAllInFilter() {
	const token = loadingState.begin()
	try {
		const startIndex = (currentPage.value - 1) * itemsPerPage.value
		const projectIds = (await getFilteredProjectIds()).slice(startIndex)
		await moderationQueue.setQueue(projectIds)

		const targetProjectId = await findFirstEligibleProject()

		if (!targetProjectId) {
			addNotification({
				title: t('no-projects-available', '没有可审核的项目'),
				text: t('queue-already-reviewed', '队列中的项目均已审核，或已被其他审核员锁定。'),
				type: 'warning',
			})
			return
		}

		await navigateToModerationProject(targetProjectId)
	} finally {
		loadingState.end(token)
	}
}

async function startFromProject(projectId: string) {
	const token = loadingState.begin()
	try {
		const allFilteredProjectIds = await getFilteredProjectIds()
		const projectIndex = allFilteredProjectIds.indexOf(projectId)
		const projectIds = projectIndex === -1 ? [projectId] : allFilteredProjectIds.slice(projectIndex)
		await moderationQueue.setQueue(projectIds)

		const targetProjectId = await findFirstEligibleProject()

		if (!targetProjectId) {
			addNotification({
				title: t('no-projects-available', '没有可审核的项目'),
				text: t('queue-already-reviewed', '队列中的项目均已审核，或已被其他审核员锁定。'),
				type: 'warning',
			})
			return
		}

		await navigateToModerationProject(targetProjectId)
	} finally {
		loadingState.end(token)
	}
}

async function reviewSkippedQueue() {
	const token = loadingState.begin()
	try {
		await moderationQueue.startSkippedReview()

		const targetProjectId = await findFirstEligibleProject()

		if (!targetProjectId) {
			addNotification({
				title: t('no-projects-available', '没有可审核的项目'),
				text: t(
					'skipped-projects-already-reviewed',
					'此前跳过的项目均已审核，或已被其他审核员锁定。',
				),
				type: 'warning',
			})
			return
		}

		await navigateToModerationProject(targetProjectId)
	} finally {
		loadingState.end(token)
	}
}
</script>

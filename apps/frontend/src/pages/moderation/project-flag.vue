<template>
	<div class="flex flex-col gap-6">
		<div class="universal-card flex flex-col gap-2 text-sm">
			<p class="m-0 font-semibold text-contrast">
				{{ t('staged-changes-not-live', '暂存中的更改不会影响线上规则，直到完成部署。') }}
			</p>
			<p v-if="deploymentPending" role="status" class="m-0 text-secondary">
				{{ t('loading-live-deployment', '正在加载线上部署……') }}
			</p>
			<div v-else-if="deploymentError" role="alert" class="flex flex-wrap items-center gap-2">
				<span class="text-red">{{
					t('load-live-deployment-error', '无法加载线上部署：{error}', {
						error: errorMessage(deploymentError),
					})
				}}</span>
				<Button :disabled="deploymentFetching" @click="refetchDeployment()">
					{{ t('retry', '重试') }}
				</Button>
			</div>
			<p v-else-if="deployment" class="m-0 break-words text-secondary">
				{{ t('live-revision', '线上版本') }} <code>{{ deployment.ruleset_id }}</code> ·
				{{ t('deployed-at', '部署时间') }} {{ formatDate(deployment.deployed_at) }}
				<template v-if="deployment.deployed_by">
					{{ t('deployed-by', '操作人') }}
					<NuxtLink :to="`/user/${deployment.deployed_by}`" class="text-link">{{
						deployment.deployed_by
					}}</NuxtLink></template
				>
			</p>
			<p v-else class="m-0 text-secondary">
				{{ t('no-rules-deployed', '尚未部署任何规则。') }}
			</p>
			<Button :disabled="isDeploying || isBusy || isEditing" @click="confirmStagingDeploy">
				<LoaderCircleIcon v-if="isDeploying" class="animate-spin" />
				{{
					isDeploying
						? t('deploying', '正在部署……')
						: t('deploy-current-staging', '部署当前暂存版本')
				}}
			</Button>
			<p v-if="deployError" role="alert" class="m-0 text-red">
				{{
					t('deploy-staging-error', '无法部署暂存版本：{error}', {
						error: errorMessage(deployError),
					})
				}}
			</p>
			<p v-if="deploySuccess" role="status" class="m-0 text-green">
				{{ t('staging-deployed', '当前暂存版本已成功部署。') }}
			</p>
		</div>
		<div class="flex flex-wrap items-center justify-between gap-3">
			<NavTabs :links="tabs" query="tab" />
			<Button
				v-if="showRules"
				type="colored"
				color="brand"
				:disabled="isBusy || isEditing"
				@click="openCreate"
			>
				<PlusIcon />
				{{ t('create-rule', '创建规则') }}
			</Button>
			<div v-else-if="showRuns" class="flex flex-wrap items-center gap-3">
				<span
					v-if="runsView && runsView.numScanning > 0"
					role="status"
					class="inline-flex items-center gap-2 text-sm text-secondary"
				>
					<LoaderCircleIcon class="size-4 animate-spin" />
					{{
						t('scanning-projects', '{count} 个项目正在扫描……', {
							count: runsView.numScanning,
						})
					}}
					<span aria-hidden="true">·</span>
					<span
						:title="
							t(
								'activity-workers-tooltip',
								'显示近期轮询过的 Temporal 活动工作进程；近期停止的进程可能仍会显示。',
							)
						"
						:class="{ 'text-red': runsView.numWorkers === 0 }"
					>
						{{
							t('worker-count', '{count} 个工作进程', {
								count: runsView.numWorkers,
							})
						}}
					</span>
				</span>
				<Button
					type="colored"
					color="brand"
					:disabled="!runsView || runsView.isStarting"
					@click="runsView?.openStartRun()"
				>
					<LoaderCircleIcon v-if="runsView?.isStarting" class="animate-spin" />
					<PlusIcon v-else />
					{{
						runsView?.isStarting ? t('starting-run', '正在启动扫描……') : t('start-run', '启动扫描')
					}}
				</Button>
			</div>
		</div>

		<ProjectFlagRuns v-if="showRuns" ref="runsView" />
		<ProjectFlagModules v-if="showModules" />

		<NewModal
			ref="ruleModal"
			:header="editingId === null ? t('create-rule', '创建规则') : t('edit-rule', '编辑规则')"
			:disable-close="isSaving && isEditing"
			:on-hide="handleEditorHide"
		>
			<form
				v-if="isEditing"
				class="flex w-[48rem] max-w-full flex-col gap-3"
				@submit.prevent="saveRule"
			>
				<label for="project-flag-name" class="font-semibold text-contrast">
					{{ t('rule-name', '规则名称') }}
				</label>
				<Input
					id="project-flag-name"
					v-model="form.name"
					:maxlength="1023"
					:disabled="isSaving"
					:placeholder="t('rule-name-placeholder', '输入规则名称')"
				/>
				<label for="project-flag-expression" class="font-semibold text-contrast">
					{{ t('rhai-expression', 'Rhai 表达式') }}
				</label>
				<RhaiExpressionEditor
					id="project-flag-expression"
					v-model="form.expression"
					:disabled="isSaving"
				/>
				<ProjectFlagInputSchema>
					<template #reference>
						<a
							href="https://rhai.rs/book/language/comments.html"
							target="_blank"
							rel="noopener noreferrer"
							class="w-fit text-sm text-link"
						>
							{{ t('rhai-reference', 'Rhai 语言参考') }}
						</a>
					</template>
				</ProjectFlagInputSchema>
				<ProjectFlagRuleTester
					v-model:patterns="patterns"
					v-model:decision-questions="decisionQuestions"
					:pattern-errors="patternErrors"
					:decision-questions-errors="decisionQuestionsErrors"
					:expression="form.expression"
					:disabled="isSaving"
				/>
				<p
					v-if="Array.from(form.expression).length > 65535"
					role="alert"
					class="m-0 text-sm text-red"
				>
					{{ t('expression-too-long', '表达式最多可包含 65,535 个字符。') }}
				</p>
				<p v-if="saveError" role="alert" class="m-0 text-sm text-red">
					{{ t('save-rule-error', '无法保存规则：{error}', { error: errorMessage(saveError) }) }}
				</p>
				<div class="flex justify-end gap-2">
					<Button :disabled="isSaving" @click="closeEditor">{{ t('cancel', '取消') }}</Button>
					<Button
						type="colored"
						color="brand"
						native-type="submit"
						:disabled="isSaving || !isValid"
					>
						<LoaderCircleIcon v-if="isSaving" class="animate-spin" />
						{{ isSaving ? t('saving', '保存中……') : t('save-rule', '保存规则') }}
					</Button>
				</div>
			</form>
		</NewModal>

		<div
			v-if="showRules && isPending"
			role="status"
			class="universal-card flex items-center justify-center gap-2 py-8"
		>
			<LoaderCircleIcon class="animate-spin" />
			{{ t('loading-project-flag-rules', '正在加载项目标记规则……') }}
		</div>
		<div
			v-else-if="showRules && isError"
			role="alert"
			class="universal-card flex flex-col items-start gap-3"
		>
			<p class="m-0 text-red">
				{{ t('load-rules-error', '无法加载项目标记规则：{error}', { error: errorMessage(error) }) }}
			</p>
			<Button :disabled="isFetching" @click="refetch()">{{ t('retry', '重试') }}</Button>
		</div>
		<template v-else-if="showRules">
			<div v-if="rules.length === 0" class="universal-card flex flex-col gap-2 py-8 text-center">
				<h2 class="m-0 text-lg font-bold text-contrast">
					{{
						offset === 0
							? t('no-project-flag-rules', '暂无项目标记规则')
							: t('no-rules-this-page', '本页没有规则')
					}}
				</h2>
				<p class="m-0 text-secondary">
					{{
						offset === 0
							? t('create-rule-to-start', '创建一条规则以开始使用。')
							: t('previous-page-for-rules', '返回上一页查看更多规则。')
					}}
				</p>
			</div>
			<article
				v-for="rule in rules"
				:key="rule.id"
				class="universal-card flex min-w-0 flex-col gap-3"
			>
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div class="min-w-0">
						<h2 class="m-0 break-words text-lg font-bold text-contrast">
							{{ rule.name }}
							<span v-if="!rule.enabled" class="text-sm font-normal text-secondary">
								（{{ t('disabled', '已禁用') }}）
							</span>
						</h2>
						<p
							class="m-0 text-sm text-secondary"
							:title="
								t(
									'rule-comparison-tooltip',
									'比较规则 ID、名称、参数及启用状态，不包括审计元数据；共享模块不参与比较。',
								)
							"
						>
							{{
								!rule.enabled
									? rule.deployment_status === 'outdated'
										? t('disabled-live-until-deploy', '已禁用 · 下次部署前仍在线上生效')
										: t('disabled-excluded', '已禁用 · 不参与扫描和部署')
									: rule.deployment_status === 'current'
										? t('deployed-current-definition', '已部署 · 当前定义')
										: rule.deployment_status === 'outdated'
											? t('outdated-definition', '已过期 · 定义与线上版本不同')
											: t('not-deployed', '未部署')
							}}
						</p>
						<p class="m-0 mt-1 text-sm text-secondary">
							{{
								t('created-updated', '创建于 {created} · 更新于 {updated}', {
									created: formatDate(rule.created_at),
									updated: formatDate(rule.updated_at),
								})
							}}
						</p>
					</div>
					<div class="flex items-center gap-2">
						<LoaderCircleIcon
							v-if="isToggling && toggleVariables?.id === rule.id"
							class="animate-spin"
						/>
						<span class="text-sm text-secondary">
							{{ rule.enabled ? t('enabled', '已启用') : t('disabled', '已禁用') }}
						</span>
						<Toggle
							:model-value="rule.enabled"
							:disabled="isBusy || isEditing"
							:aria-label="
								rule.enabled ? t('disable-rule', '禁用规则') : t('enable-rule', '启用规则')
							"
							@update:model-value="toggleEnabled(rule)"
						/>
						<Button :disabled="isBusy || isEditing" @click="openEdit(rule)">
							<EditIcon />
							{{ t('edit', '编辑') }}
						</Button>
						<Button
							type="colored"
							color="red"
							:disabled="isBusy || isEditing"
							@click="confirmDelete(rule)"
						>
							<TrashIcon />
							{{ t('delete', '删除') }}
						</Button>
					</div>
				</div>
				<p
					v-if="toggleError && toggleVariables?.id === rule.id"
					role="alert"
					class="m-0 text-sm text-red"
				>
					{{
						t('toggle-rule-error', '无法{action}规则：{error}', {
							action: rule.enabled ? '禁用' : '启用',
							error: errorMessage(toggleError),
						})
					}}
				</p>
				<pre
					class="m-0 max-h-64 overflow-auto rounded-lg bg-bg-raised p-3 text-sm"
				><code>{{ rule.params.expression }}</code></pre>
				<div
					v-if="ruleToDelete?.id === rule.id"
					class="flex flex-col gap-3 rounded-lg border border-divider p-3"
					role="group"
					:aria-label="t('confirm-rule-deletion', '确认删除规则')"
				>
					<p class="m-0 text-contrast">
						{{
							t('delete-rule-confirmation', '确定要删除“{name}”吗？此操作无法撤销。', {
								name: rule.name,
							})
						}}
					</p>
					<p class="m-0 text-sm text-secondary">
						{{ t('existing-flags-preserved', '现有标记将保留，但不再关联此规则。') }}
					</p>
					<p v-if="deleteError" role="alert" class="m-0 text-sm text-red">
						{{
							t('delete-rule-error', '无法删除规则：{error}', { error: errorMessage(deleteError) })
						}}
					</p>
					<div class="flex justify-end gap-2">
						<Button :disabled="isDeleting" @click="ruleToDelete = null">
							{{ t('cancel', '取消') }}
						</Button>
						<Button type="colored" color="red" :disabled="isDeleting" @click="deleteRule(rule.id)">
							<LoaderCircleIcon v-if="isDeleting" class="animate-spin" />
							{{ isDeleting ? t('deleting', '删除中……') : t('delete-rule', '删除规则') }}
						</Button>
					</div>
				</div>
			</article>

			<div
				v-if="offset > 0 || rules.length > 0"
				class="flex flex-wrap items-center justify-between gap-3"
			>
				<p class="m-0 text-sm text-secondary" role="status">
					<template v-if="rules.length">
						{{
							t('showing-rule-range', '正在显示第 {start}–{end} 条规则', {
								start: offset + 1,
								end: offset + rules.length,
							})
						}}
					</template>
					<template v-else>{{ t('no-rules-this-page', '本页没有规则') }}</template>
				</p>
				<div class="flex gap-2">
					<Button
						:disabled="offset === 0 || isFetching || isBusy || isEditing"
						@click="changePage(-1)"
					>
						{{ t('previous-page', '上一页') }}
					</Button>
					<Button
						:disabled="!hasNextPage || isFetching || isBusy || isEditing"
						@click="changePage(1)"
					>
						{{ t('next-page', '下一页') }}
					</Button>
				</div>
			</div>
		</template>
	</div>
</template>

<script setup lang="ts">
import {
	BoxIcon,
	EditIcon,
	HistoryIcon,
	LoaderCircleIcon,
	PlusIcon,
	TagCategoryFlagIcon,
	TrashIcon,
} from '@modrinth/assets'
import { Button, injectModrinthClient, Input, NavTabs, NewModal, Toggle } from '@modrinth/ui'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import type { DecisionQuestionEntry } from '~/components/ui/moderation/project-flag/DecisionQuestionsEditor.vue'
import type { FileScanPattern } from '~/components/ui/moderation/project-flag/FileScanPatternsEditor.vue'
import ProjectFlagInputSchema from '~/components/ui/moderation/project-flag/ProjectFlagInputSchema.vue'
import ProjectFlagModules from '~/components/ui/moderation/project-flag/ProjectFlagModules.vue'
import ProjectFlagRuleTester from '~/components/ui/moderation/project-flag/ProjectFlagRuleTester.vue'
import ProjectFlagRuns from '~/components/ui/moderation/project-flag/ProjectFlagRuns.vue'
import RhaiExpressionEditor from '~/components/ui/moderation/project-flag/RhaiExpressionEditor.vue'
import { useModerationChinese } from '~/composables/moderation-chinese'
import { projectFlagDeploymentQueryOptions } from '~/composables/queries/project-flag'

const t = useModerationChinese()
useHead({ title: t('project-flag.title', '项目标记规则 - Moningm') })

const route = useRoute()
const showRuns = computed(() => route.query.tab === 'runs')
const showModules = computed(() => route.query.tab === 'modules')
const showRules = computed(() => !showRuns.value && !showModules.value)
const runsView = useTemplateRef<InstanceType<typeof ProjectFlagRuns>>('runsView')
const tabs = [
	{ label: t('tab-rules', '规则'), href: '', icon: TagCategoryFlagIcon },
	{ label: t('tab-runs', '扫描记录'), href: 'runs', icon: HistoryIcon },
	{ label: t('tab-modules', '模块'), href: 'modules', icon: BoxIcon },
]

const client = injectModrinthClient()
const api = client.labrinth.project_flags_internal
const queryClient = useQueryClient()
const {
	data: deployment,
	isPending: deploymentPending,
	error: deploymentError,
	isFetching: deploymentFetching,
	refetch: refetchDeployment,
} = useQuery(projectFlagDeploymentQueryOptions(client))
const {
	mutate: deployStaging,
	isPending: isDeploying,
	error: deployError,
	isSuccess: deploySuccess,
} = useMutation({
	mutationFn: () => api.deployStaging(),
	retry: false,
	onSuccess: async () => {
		await queryClient.invalidateQueries({ queryKey: ['moderation', 'project-flag'] })
	},
})
function confirmStagingDeploy() {
	if (
		window.confirm(
			t(
				'confirm-staging-deploy',
				'确定将当前已保存的暂存规则和共享模块部署到线上吗？部署将包含新增、修改和删除，不会运行测试扫描；未保存的更改不会包含在内。',
			),
		)
	)
		deployStaging()
}
type Rule = Awaited<ReturnType<typeof api.get>>

const PAGE_SIZE = 25
const queryKey = ['moderation', 'project-flag', 'rules'] as const
const offset = ref(0)
const { data, isPending, isError, error, isFetching, refetch } = useQuery({
	queryKey: computed(() => [...queryKey, { limit: PAGE_SIZE + 1, offset: offset.value }]),
	queryFn: () => api.list({ limit: PAGE_SIZE + 1, offset: offset.value }),
	enabled: showRules,
})
const rules = computed(() => data.value?.slice(0, PAGE_SIZE) ?? [])
const hasNextPage = computed(() => (data.value?.length ?? 0) > PAGE_SIZE)

const DEFAULT_RULE = `print(\`\${project.name}: \${project.summary}\`);
if project.slug == "foo" {
	[#{ key: "illegal_slug", reason: "项目 slug 不合法" }]
} else {
	[]
}`

const ruleModal = useTemplateRef<InstanceType<typeof NewModal>>('ruleModal')
const isEditing = ref(false)
const editingId = ref<string | null>(null)
const form = reactive({ name: '', expression: '' })
const patterns = ref<FileScanPattern[]>([])
const decisionQuestions = ref<DecisionQuestionEntry[]>([])
const decisionQuestionsErrors = computed(() => {
	const keys = decisionQuestions.value.map((entry) => entry.key.trim())
	return decisionQuestions.value.map((entry) => {
		const key = entry.key.trim()
		if (!key) return t('decision-question-key-required', '请输入决策问题键。')
		if (keys.indexOf(key) !== keys.lastIndexOf(key)) {
			return t('decision-question-key-unique', '每个决策问题键必须唯一。')
		}
		if (!entry.question.trim()) return t('decision-question-required', '请输入问题内容。')
		if (entry.include_context.length === 0)
			return t('context-field-required', '至少选择一个上下文字段。')
		return ''
	})
})
const patternErrors = computed(() => {
	const names = patterns.value.map((entry) => entry.name.trim())
	return patterns.value.map((entry) => {
		const name = entry.name.trim()
		if (!name) return t('pattern-name-required', '请输入匹配模式名称。')
		if (names.indexOf(name) !== names.lastIndexOf(name)) {
			return t('pattern-name-unique', '每个匹配模式都必须使用唯一名称。')
		}
		if (!entry.pattern.trim()) return t('regex-pattern-required', '请输入正则表达式。')
		return ''
	})
})
const ruleToDelete = ref<Rule | null>(null)
const isValid = computed(
	() =>
		form.name.trim().length > 0 &&
		Array.from(form.name).length <= 1023 &&
		form.expression.length > 0 &&
		Array.from(form.expression).length <= 65535 &&
		patternErrors.value.every((error) => !error) &&
		decisionQuestionsErrors.value.every((error) => !error),
)

const {
	mutate: save,
	isPending: isSaving,
	error: saveError,
	reset: resetSave,
} = useMutation({
	mutationFn: ({
		id,
		name,
		params,
	}: {
		id: string | null
		name: string
		params: Rule['params']
	}) => (id === null ? api.create({ name, params }) : api.update(id, { name, params })),
	onSuccess: async (_, { id }) => {
		isEditing.value = false
		await nextTick()
		closeEditor()
		if (id === null) offset.value = 0
		await queryClient.invalidateQueries({ queryKey: ['moderation', 'project-flag'] })
	},
})

const {
	mutate: deleteRule,
	isPending: isDeleting,
	error: deleteError,
	reset: resetDelete,
} = useMutation({
	mutationFn: (id: string) => api.delete(id),
	onSuccess: async () => {
		ruleToDelete.value = null
		if (rules.value.length === 1 && offset.value > 0) {
			offset.value = Math.max(0, offset.value - PAGE_SIZE)
		}
		await queryClient.invalidateQueries({ queryKey: ['moderation', 'project-flag'] })
	},
})
const {
	mutate: setEnabled,
	isPending: isToggling,
	error: toggleError,
	variables: toggleVariables,
} = useMutation({
	mutationFn: ({ id, name, params, enabled }: Pick<Rule, 'id' | 'name' | 'params' | 'enabled'>) =>
		api.update(id, { name, params, enabled }),
	onSuccess: async () => {
		await queryClient.invalidateQueries({ queryKey: ['moderation', 'project-flag'] })
	},
})
const isBusy = computed(() => isSaving.value || isDeleting.value || isToggling.value)

function toggleEnabled(rule: Rule) {
	setEnabled({ id: rule.id, name: rule.name, params: rule.params, enabled: !rule.enabled })
}

function openCreate() {
	resetSave()
	ruleToDelete.value = null
	editingId.value = null
	form.name = ''
	form.expression = DEFAULT_RULE
	patterns.value = []
	decisionQuestions.value = []
	isEditing.value = true
	ruleModal.value?.show()
}

function openEdit(rule: Rule) {
	resetSave()
	ruleToDelete.value = null
	editingId.value = rule.id
	form.name = rule.name
	form.expression = rule.params.expression
	patterns.value = Object.entries(rule.params.scan_files_for).map(([name, pattern]) => ({
		name,
		pattern,
	}))
	decisionQuestions.value = Object.entries(rule.params.decision_questions).map(
		([key, { question, include_context }]) => ({
			key,
			question,
			include_context: [...include_context],
		}),
	)
	isEditing.value = true
	ruleModal.value?.show()
}

function closeEditor() {
	ruleModal.value?.hide()
}

function handleEditorHide() {
	isEditing.value = false
	resetSave()
}

function saveRule() {
	if (!isValid.value || isBusy.value) return
	save({
		id: editingId.value,
		name: form.name,
		params: {
			expression: form.expression,
			decision_questions: Object.fromEntries(
				decisionQuestions.value.map((entry) => [
					entry.key.trim(),
					{ question: entry.question, include_context: [...entry.include_context] },
				]),
			),
			scan_files_for: Object.fromEntries(
				patterns.value.map((entry) => [entry.name.trim(), entry.pattern]),
			),
		},
	})
}

function confirmDelete(rule: Rule) {
	resetDelete()
	ruleToDelete.value = rule
}

function changePage(direction: number) {
	ruleToDelete.value = null
	offset.value = Math.max(0, offset.value + direction * PAGE_SIZE)
}

function formatDate(value: string) {
	return new Date(value).toLocaleString('zh-CN', { timeZone: 'UTC', timeZoneName: 'short' })
}

function errorMessage(value: unknown) {
	return value instanceof Error ? value.message : t('try-again', '请重试。')
}
</script>

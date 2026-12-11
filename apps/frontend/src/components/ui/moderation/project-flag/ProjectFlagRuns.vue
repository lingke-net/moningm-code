<template>
	<div class="flex min-w-0 flex-col gap-4">
		<p v-if="activityError" role="alert" class="m-0 text-red">
			{{
				t('load-scan-activity-error', '无法加载扫描活动：{error}', {
					error: errorMessage(activityError),
				})
			}}
		</p>
		<p class="m-0 text-sm text-secondary">
			{{
				t(
					'runs-retention-help',
					'扫描记录来自 Temporal，并会按照其配置的历史记录保留期限保存。已存储的评估结果和已部署规则集的保留时间不受该期限影响。',
				)
			}}
		</p>
		<div v-if="isPending" role="status" class="universal-card flex items-center gap-2">
			<LoaderCircleIcon class="animate-spin" />
			{{ t('loading-project-flag-runs', '正在加载项目标记扫描记录……') }}
		</div>
		<div v-if="isError" role="alert" class="universal-card flex flex-col items-start gap-3">
			<p class="m-0 text-red">
				{{ t('load-runs-error', '无法加载扫描记录：{error}', { error: errorMessage(error) }) }}
			</p>
			<Button :disabled="isFetching" @click="refetch()">{{ t('retry', '重试') }}</Button>
		</div>
		<Table
			v-if="data"
			:columns="columns"
			:data="runs"
			row-key="id"
			row-clickable
			row-class="cursor-pointer"
			table-layout="auto"
			table-min-width="60rem"
			@row-click="openRun"
		>
			<template #cell-id="{ row }"
				><code class="text-xs">{{ row.id }}</code></template
			>
			<template #cell-started_at="{ row }">{{ formatDate(row.started_at) }}</template>
			<template #cell-started_by="{ row }">
				<NuxtLink
					v-if="row.started_by"
					data-no-row-click
					:to="`/user/${row.started_by.id}`"
					class="text-link"
					>{{ row.started_by.username }}</NuxtLink
				>
				<span v-else class="text-secondary">{{ t('unknown', '未知') }}</span>
			</template>
			<template #cell-status="{ row }">
				<span class="inline-flex items-center gap-2"
					><LoaderCircleIcon v-if="isRunning(row.status)" class="size-4 animate-spin" />{{
						formatStatus(row.status)
					}}</span
				>
			</template>
			<template #cell-view="{ row }">
				<div class="flex items-center gap-2" data-no-row-click>
					<Button
						:aria-label="t('view-run', '查看扫描记录 {id}', { id: row.id })"
						@click="openRun(row)"
					>
						{{ t('view', '查看') }}
					</Button>
					<IconButton
						type="quiet"
						color="red"
						:circular="false"
						:disabled="isDeleting"
						:label="t('delete-run', '删除扫描记录 {id}', { id: row.id })"
						@click="confirmDelete(row)"
					>
						<TrashIcon />
					</IconButton>
				</div>
			</template>
			<template #empty-state
				><p class="p-6 text-center text-secondary">
					{{
						offset === 0
							? t('no-project-flag-runs', '暂无项目标记扫描记录。')
							: t('no-runs-this-page', '本页没有扫描记录。')
					}}
				</p></template
			>
		</Table>
		<div class="flex flex-wrap items-center justify-between gap-3">
			<p role="status" class="m-0 text-sm text-secondary">
				<template v-if="runs.length">
					{{
						t('runs-range', '正在显示第 {start}–{end} 条', {
							start: (offset + 1).toLocaleString('zh-CN'),
							end: (offset + runs.length).toLocaleString('zh-CN'),
						})
					}}
				</template>
				<template v-else>
					{{ t('page-number', '第 {page} 页', { page: offset / PAGE_SIZE + 1 }) }}
				</template>
			</p>
			<div class="flex gap-2">
				<Button :disabled="offset === 0 || isFetching" @click="offset -= PAGE_SIZE">{{
					t('previous-page', '上一页')
				}}</Button>
				<Button :disabled="!hasNextPage || isFetching" @click="offset += PAGE_SIZE">
					{{ t('next-page', '下一页') }}
				</Button>
			</div>
		</div>

		<NewModal
			ref="deleteModal"
			:header="t('delete-run-title', '删除扫描记录')"
			:disable-close="isDeleting && runToDelete !== null"
			:on-hide="closeDelete"
		>
			<div v-if="runToDelete" class="flex w-[32rem] max-w-full flex-col gap-4">
				<p class="m-0 break-words">
					{{ t('delete-run-question', '确定删除扫描记录 {id} 吗？', { id: runToDelete.id }) }}
				</p>
				<p class="m-0 text-secondary">
					{{
						t(
							'delete-run-warning',
							'此操作会终止正在运行的任务，并永久删除其 Temporal 历史记录、结果及未保留的非活动项目标记。活动标记和保留的标记会保留，并解除与此扫描记录的关联。此操作无法撤销。',
						)
					}}
				</p>
				<p v-if="deleteError" role="alert" class="m-0 text-red">
					{{
						t('delete-run-error', '无法删除扫描记录：{error}', { error: errorMessage(deleteError) })
					}}
				</p>
				<div class="flex justify-end gap-2">
					<Button :disabled="isDeleting" @click="deleteModal?.hide()">{{
						t('cancel', '取消')
					}}</Button>
					<Button
						type="colored"
						color="red"
						:disabled="isDeleting"
						@click="deleteRun(runToDelete.id)"
					>
						<LoaderCircleIcon v-if="isDeleting" class="animate-spin" />
						<TrashIcon v-else />
						{{
							isDeleting ? t('deleting-run', '正在删除……') : t('delete-run-title', '删除扫描记录')
						}}
					</Button>
				</div>
			</div>
		</NewModal>

		<NewModal
			ref="startRunModal"
			:header="t('start-run-title', '启动扫描')"
			:disable-close="isStarting"
			:on-hide="resetStartRun"
		>
			<div class="flex w-[36rem] max-w-full flex-col gap-4">
				<p class="m-0 text-secondary">
					{{
						t(
							'start-run-help',
							'使用当前暂存规则扫描项目。启动扫描不会部署规则，也不会应用扫描结果。',
						)
					}}
				</p>
				<RadioButtons v-model="startMode" :items="startRunModes">
					<template #default="{ item }">
						{{
							item === 'all'
								? t('full-run-option', '完整扫描（审核队列中的所有项目）')
								: t('selected-projects-option', '指定项目')
						}}
					</template>
				</RadioButtons>
				<div v-if="startMode === 'selected'" class="flex flex-col gap-2">
					<label for="start-run-project-ids" class="font-semibold text-contrast">
						{{ t('project-ids', '项目 ID') }}
					</label>
					<p class="m-0 text-sm text-secondary">
						{{ t('one-project-id-per-line', '每行输入一个项目 ID。') }}
					</p>
					<Textarea
						id="start-run-project-ids"
						v-model="projectIdsInput"
						:rows="8"
						resize="vertical"
						:disabled="isStarting"
						placeholder="abcdefgh"
					/>
					<p class="m-0 text-sm text-secondary">
						{{ projectIdInputs.length }}
						{{ t('project-count', '{count} 个项目', { count: projectIdInputs.length }) }}
					</p>
				</div>
				<p v-if="startError" role="alert" class="m-0 text-red">
					{{ t('start-run-error', '无法启动扫描：{error}', { error: errorMessage(startError) }) }}
				</p>
				<div class="flex justify-end gap-2">
					<Button :disabled="isStarting" @click="startRunModal?.hide()">{{
						t('cancel', '取消')
					}}</Button>
					<Button
						type="colored"
						color="brand"
						:disabled="!canStartRun || isStarting"
						@click="submitStartRun"
					>
						<LoaderCircleIcon v-if="isStarting" class="animate-spin" />
						{{ isStarting ? t('starting-run', '正在启动……') : t('start-run-title', '启动扫描') }}
					</Button>
				</div>
			</div>
		</NewModal>

		<NewModal
			ref="runModal"
			:header="t('project-flag-run', '项目标记扫描记录')"
			:disable-close="isDeploying"
			:on-hide="closeRun"
		>
			<div v-if="selectedRun" class="flex w-[64rem] max-w-full flex-col gap-4">
				<p v-if="runDetailError" role="alert" class="m-0 text-red">
					{{
						t('refresh-temporal-error', '无法刷新 Temporal 执行状态：{error}', {
							error: errorMessage(runDetailError),
						})
					}}
				</p>
				<p v-if="historyUnavailable" role="status" class="m-0 text-secondary">
					{{
						t(
							'temporal-history-unavailable',
							'Temporal 历史记录不可用。以下元数据来自上次加载的快照，并非当前执行状态。仍可查看已存储结果，但无法部署此扫描记录。',
						)
					}}
				</p>
				<dl class="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
					<dt class="font-semibold text-contrast">{{ t('run-id', '扫描记录 ID') }}</dt>
					<dd class="m-0 break-all font-mono">{{ selectedRun.id }}</dd>
					<dt class="font-semibold text-contrast">{{ t('tested-revision', '已测试版本') }}</dt>
					<dd class="m-0 break-all font-mono">
						{{ selectedRun.ruleset_id ?? t('unavailable', '不可用') }}
					</dd>
					<dt class="font-semibold text-contrast">{{ t('status', '状态') }}</dt>
					<dd class="m-0">
						{{
							historyUnavailable
								? t('history-expired', '不可用（已删除或过期）')
								: formatStatus(selectedRun.status)
						}}
					</dd>
					<dt class="font-semibold text-contrast">{{ t('started-by', '发起人') }}</dt>
					<dd class="m-0">
						<NuxtLink
							v-if="selectedRun.started_by"
							:to="`/user/${selectedRun.started_by.id}`"
							class="text-link"
							>{{ selectedRun.started_by.username }}</NuxtLink
						>
						<span v-else>{{ t('unknown', '未知') }}</span>
					</dd>
					<dt class="font-semibold text-contrast">{{ t('started-at', '开始时间') }}</dt>
					<dd class="m-0">{{ formatDate(selectedRun.started_at) }}</dd>
					<dt class="font-semibold text-contrast">{{ t('completed-at', '完成时间') }}</dt>
					<dd class="m-0">{{ formatDate(selectedRun.completed_at) }}</dd>
					<dt class="font-semibold text-contrast">
						{{ t('originally-queued', '最初排队项目数') }}
					</dt>
					<dd class="m-0">{{ selectedRun.total_projects }}</dd>
					<dt class="font-semibold text-contrast">
						{{ t('completed-including-skipped', '已完成（包括跳过项）') }}
					</dt>
					<dd class="m-0">{{ selectedRun.num_scanned }}</dd>
					<dt class="font-semibold text-contrast">{{ t('flagged', '已标记项目') }}</dt>
					<dd class="m-0">{{ selectedRun.num_flagged }}</dd>
					<dt class="font-semibold text-contrast">
						{{ t('total-flag-violations', '违规标记总数') }}
					</dt>
					<dd class="m-0">{{ selectedRun.num_flags }}</dd>
					<dt class="font-semibold text-contrast">
						{{ t('would-be-approved', '预计通过（无标记）') }}
					</dt>
					<dd class="m-0">{{ selectedRun.num_no_flags }}</dd>
					<dt class="font-semibold text-contrast">{{ t('errors', '错误') }}</dt>
					<dd class="m-0">{{ selectedRun.num_errors }}</dd>
					<dt class="font-semibold text-contrast">
						{{ t('skipped-deleted', '已跳过（已删除）') }}
					</dt>
					<dd class="m-0">{{ selectedRun.num_skipped }}</dd>
				</dl>
				<p
					v-if="selectedRun.error !== null"
					role="alert"
					class="m-0 whitespace-pre-wrap break-words text-red"
				>
					{{ t('run-error', '扫描记录错误：{error}', { error: selectedRun.error }) }}
				</p>
				<div
					v-if="!historyUnavailable && selectedRun.status === 'completed'"
					class="flex flex-col items-start gap-3"
				>
					<Button
						type="colored"
						color="brand"
						:disabled="!canDeploy || confirmingDeploy"
						@click="confirmingDeploy = true"
					>
						{{
							alreadyDeployed
								? t('rules-already-deployed', '规则已部署')
								: t('deploy-rules', '部署规则')
						}}
					</Button>
					<p v-if="!selectedRun.ruleset_id" class="m-0 text-sm text-secondary">
						{{ t('run-has-no-tested-revision', '此扫描记录没有可供部署的已测试版本。') }}
					</p>
					<p v-if="deploymentError" role="alert" class="m-0 text-red">
						{{
							t('load-deployment-status-error', '无法加载部署状态：{error}', {
								error: errorMessage(deploymentError),
							})
						}}
					</p>
					<div
						v-if="confirmingDeploy"
						role="group"
						:aria-label="t('confirm-rules-deployment', '确认部署规则')"
						class="flex flex-col gap-3 rounded-lg border border-divider p-3"
					>
						<p class="m-0 break-words">
							{{ t('confirm-deploy-tested-revision', '确定部署此扫描记录测试过的规则和模块版本') }}
							<code>{{ selectedRun.ruleset_id }}</code>
							{{
								t(
									'confirm-deploy-tested-revision-suffix',
									'吗？该版本将用于项目协调，不会部署当前暂存的编辑内容。',
								)
							}}
						</p>
						<p class="m-0 text-secondary">
							{{
								t(
									'deploy-does-not-apply-results',
									'此操作不会应用本次扫描结果，也不会更改项目状态。',
								)
							}}
						</p>
						<p v-if="deployError" role="alert" class="m-0 text-red">
							{{
								t('deploy-rules-error', '无法部署规则：{error}', {
									error: errorMessage(deployError),
								})
							}}
						</p>
						<div class="flex justify-end gap-2">
							<Button :disabled="isDeploying" @click="cancelDeploy">{{
								t('cancel', '取消')
							}}</Button>
							<Button
								type="colored"
								color="brand"
								:disabled="!canDeploy"
								@click="deployRules(selectedRun.id)"
							>
								<LoaderCircleIcon v-if="isDeploying" class="animate-spin" />
								{{
									isDeploying ? t('deploying-rules', '正在部署……') : t('deploy-rules', '部署规则')
								}}
							</Button>
						</div>
					</div>
				</div>
				<div class="flex flex-wrap items-center justify-between gap-2">
					<h2 class="m-0 text-lg font-semibold text-contrast">
						{{ t('project-results', '项目结果') }}
					</h2>
					<div class="flex flex-wrap items-center gap-2">
						<Button :disabled="copyingProjectIds" @click="copyProjectIds">
							<LoaderCircleIcon v-if="copyingProjectIds" class="animate-spin" />
							<CheckIcon v-else-if="projectIdsCopied" />
							<ClipboardCopyIcon v-else />
							{{ projectIdsCopied ? t('copied', '已复制') : t('copy-project-ids', '复制项目 ID') }}
						</Button>
						<Combobox
							v-model="resultsSort"
							class="!w-full sm:!w-[16rem]"
							:options="resultSortOptions"
							:placeholder="t('sort-by', '排序方式')"
						/>
					</div>
				</div>
				<p v-if="copyProjectIdsError" role="alert" class="m-0 text-red">
					{{
						t('copy-project-ids-error', '无法复制项目 ID：{error}', {
							error: errorMessage(copyProjectIdsError),
						})
					}}
				</p>
				<p v-if="resultsPending" role="status" class="m-0 flex items-center gap-2">
					<LoaderCircleIcon class="animate-spin" />
					{{ t('loading-project-results', '正在加载项目结果……') }}
				</p>
				<div v-if="resultsError" role="alert" class="flex flex-col items-start gap-3">
					<p class="m-0 text-red">
						{{
							t('load-project-results-error', '无法加载项目结果：{error}', {
								error: errorMessage(resultsErrorValue),
							})
						}}
					</p>
					<Button :disabled="resultsFetching" @click="refetchResults()">{{
						t('retry', '重试')
					}}</Button>
				</div>
				<div v-if="resultsData" class="flex flex-col gap-3">
					<details
						v-for="row in resultRows"
						:key="`${selectedRun.id}:${row.projectId}`"
						class="group rounded-xl border border-solid border-surface-5 bg-surface-2"
					>
						<summary
							class="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden"
						>
							<ChevronRightIcon
								aria-hidden="true"
								class="size-5 shrink-0 transition-transform group-open:rotate-90"
							/>
							<div class="flex min-w-0 items-center gap-2">
								<img
									v-if="row.project.icon_url"
									:src="row.project.icon_url"
									alt=""
									class="size-10 rounded-lg"
								/>
								<div class="min-w-0">
									<p class="m-0 break-words font-semibold text-contrast">{{ row.project.title }}</p>
									<p class="m-0 break-all font-mono text-xs">{{ row.project.id }}</p>
								</div>
							</div>
							<span class="ml-auto text-sm font-semibold text-contrast">{{
								formatProposedReviewOutcome(row.proposed_review_outcome)
							}}</span>
							<span class="text-sm text-secondary">{{
								t('violation-count', '{count} 项违规', {
									count: row.num_flags.toLocaleString('zh-CN'),
								})
							}}</span>
							<span v-if="row.error !== null" class="text-sm text-red">{{
								t('error', '错误')
							}}</span>
						</summary>
						<div
							class="flex min-w-0 flex-col gap-4 border-0 border-t border-solid border-surface-5 p-4"
						>
							<div class="flex flex-wrap items-center justify-between gap-2 text-sm">
								<NuxtLink
									:to="`/project/${encodeURIComponent(row.project.slug ?? row.project.id)}`"
									class="text-link"
									>{{ t('view-project', '查看项目') }}</NuxtLink
								>
								<span class="text-secondary">
									{{
										t('evaluated-at', '评估时间：{date}', { date: formatDate(row.evaluated_at) })
									}}
								</span>
							</div>
							<p class="m-0 font-semibold text-contrast">
								{{
									t('review-outcome-preview', '审核结果预览：{outcome}', {
										outcome: formatProposedReviewOutcome(row.proposed_review_outcome),
									})
								}}
							</p>
							<p v-if="row.num_flags === 0" class="m-0 text-secondary">
								{{ t('no-flags-found', '未发现标记。') }}
							</p>
							<p v-if="row.flags.some((entry) => !entry.flag.active)" class="m-0 text-secondary">
								{{
									t(
										'resolved-violation-help',
										'已解决但保留的违规项仍会保留原始证据，并继续影响审核结果。',
									)
								}}
							</p>
							<article
								v-for="entry in row.flags"
								:key="entry.flag.key"
								class="flex min-w-0 flex-col gap-2 rounded-lg bg-surface-3 p-3"
							>
								<div class="flex flex-wrap items-center justify-between gap-2">
									<h3 class="m-0 break-all text-base font-semibold text-contrast">
										{{ entry.flag.key }}
									</h3>
									<span class="text-sm font-semibold text-contrast">
										{{
											entry.flag.active
												? t('current-flag', '当前标记')
												: t('resolved-retained-flag', '已解决 · 保留')
										}}
									</span>
									<span class="break-all text-sm text-secondary">{{ entry.ruleName }}</span>
								</div>
								<div
									class="max-h-80 overflow-auto whitespace-pre-wrap break-words font-mono text-sm"
									v-text="json(entry.flag)"
								/>
							</article>
							<p v-if="row.error !== null" class="m-0 whitespace-pre-wrap break-words text-red">
								{{ t('project-error', '项目错误：{error}', { error: row.error }) }}
							</p>
							<p v-if="Object.keys(row.rules).length === 0" class="m-0 text-secondary">
								{{ t('no-rule-results', '没有规则结果。') }}
							</p>
							<details v-if="row.diagnostics.length">
								<summary class="cursor-pointer font-semibold text-contrast">
									{{ t('rule-logs-and-errors', '规则日志与错误') }}
								</summary>
								<div class="flex flex-col gap-3 pt-3">
									<section
										v-for="{ rule, ruleId } in row.diagnostics"
										:key="ruleId"
										class="flex min-w-0 flex-col gap-3 rounded-lg bg-surface-3 p-4"
									>
										<h3 class="m-0 break-all text-base font-semibold text-contrast">
											{{ rule.name ?? t('deleted-rule', '已删除的规则') }}
										</h3>
										<p
											v-if="rule.error !== null"
											class="m-0 whitespace-pre-wrap break-words text-red"
										>
											{{ t('rule-error', '规则错误：{error}', { error: rule.error }) }}
										</p>

										<div class="flex min-w-0 flex-col gap-2">
											<h4 class="m-0 text-sm font-semibold text-contrast">
												{{ t('logs', '日志') }}
											</h4>
											<div
												v-if="rule.log.length"
												class="m-0 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-surface-2 p-3 font-mono text-sm"
												v-text="rule.log.join('\n')"
											/>
											<p v-else class="m-0 text-sm text-secondary">
												{{ t('no-logs', '没有日志。') }}
											</p>
										</div>
									</section>
								</div>
							</details>
						</div>
					</details>
					<p v-if="resultRows.length === 0" class="p-6 text-center text-secondary">
						{{
							isRunning(selectedRun.status)
								? t('no-project-results-running', '本页暂无项目结果，结果会自动刷新。')
								: t('no-project-results', '本页没有项目结果。')
						}}
					</p>
				</div>
				<div class="flex flex-wrap items-center justify-between gap-3">
					<p role="status" class="m-0 text-sm text-secondary">
						<template v-if="resultsData">{{
							resultRows.length
								? t('results-range', '正在显示第 {start}–{end} 条，共 {total} 条', {
										start: (resultsOffset + 1).toLocaleString('zh-CN'),
										end: (resultsOffset + resultRows.length).toLocaleString('zh-CN'),
										total: resultsData.total.toLocaleString('zh-CN'),
									})
								: t('results-count', '共 {count} 条结果', {
										count: resultsData.total.toLocaleString('zh-CN'),
									})
						}}</template>
						<template v-else>
							{{ t('page-number', '第 {page} 页', { page: resultsOffset / PAGE_SIZE + 1 }) }}
						</template>
					</p>
					<div class="flex gap-2">
						<Button
							:disabled="resultsOffset === 0 || resultsFetching"
							@click="resultsOffset -= PAGE_SIZE"
							>{{ t('previous-page', '上一页') }}</Button
						>
						<Button
							:disabled="!hasNextResults || resultsFetching"
							@click="resultsOffset += PAGE_SIZE"
							>{{ t('next-page', '下一页') }}</Button
						>
					</div>
				</div>
			</div>
		</NewModal>
	</div>
</template>

<script setup lang="ts">
import type { ProjectFlagRunResultSort } from '@modrinth/api-client'
import {
	CheckIcon,
	ChevronRightIcon,
	ClipboardCopyIcon,
	LoaderCircleIcon,
	TrashIcon,
} from '@modrinth/assets'
import {
	Button,
	Combobox,
	type ComboboxOption,
	IconButton,
	injectModrinthClient,
	NewModal,
	RadioButtons,
	Table,
	Textarea,
} from '@modrinth/ui'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { useClipboard } from '@vueuse/core'

import { useModerationChinese } from '~/composables/moderation-chinese'
import { projectFlagDeploymentQueryOptions } from '~/composables/queries/project-flag'

const t = useModerationChinese()
const client = injectModrinthClient()
const api = client.labrinth.project_flags_internal
const deploymentOptions = projectFlagDeploymentQueryOptions(client)
const {
	data: deployment,
	isPending: deploymentPending,
	error: deploymentError,
} = useQuery(deploymentOptions)
type Run = Awaited<ReturnType<typeof api.listRuns>>[number]
type RunResult = Awaited<ReturnType<typeof api.getRunResults>>['results'][number]
const PAGE_SIZE = 25
const REFRESH_INTERVAL = 10_000
const offset = ref(0)
const { data: activity, error: activityError } = useQuery({
	queryKey: ['moderation', 'project-flag', 'runs', 'activity'],
	queryFn: () => api.getRunActivity(),
	refetchInterval: REFRESH_INTERVAL,
})
const numScanning = computed(() => activity.value?.num_scanning ?? 0)
const numWorkers = computed(() => activity.value?.num_workers ?? 0)
const queryClient = useQueryClient()
type StartRunMode = 'all' | 'selected'
const startRunModal = useTemplateRef<InstanceType<typeof NewModal>>('startRunModal')
const startRunModes: StartRunMode[] = ['all', 'selected']
const startMode = ref<StartRunMode>('all')
const projectIdsInput = ref('')
const projectIdInputs = computed(() => [
	...new Set(
		projectIdsInput.value
			.split(/\s+/)
			.map((id) => id.trim())
			.filter(Boolean),
	),
])
const canStartRun = computed(() => startMode.value === 'all' || projectIdInputs.value.length > 0)
const {
	mutate: startRun,
	isPending: isStarting,
	error: startError,
	reset: resetStartRun,
} = useMutation({
	mutationFn: (projectIds: string[]) => api.startRun({ project_ids: projectIds }),
	retry: false,
	onSuccess: async () => {
		startRunModal.value?.hide()
		offset.value = 0
		await queryClient.invalidateQueries({ queryKey: ['moderation', 'project-flag', 'runs'] })
	},
})
const confirmingDeploy = ref(false)
const {
	mutate: deployRules,
	isPending: isDeploying,
	error: deployError,
	reset: resetDeploy,
} = useMutation({
	mutationFn: (id: string) => api.deployRun(id),
	retry: false,
	onSuccess: async (deployed) => {
		queryClient.setQueryData(deploymentOptions.queryKey, deployed)
		confirmingDeploy.value = false
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: ['moderation', 'project-flag', 'rules'] }),
			queryClient.invalidateQueries({ queryKey: deploymentOptions.queryKey }),
			queryClient.invalidateQueries({ queryKey: ['moderation', 'project-flag', 'runs'] }),
		])
	},
})
const selectedSnapshot = ref<Run | null>(null)
const { copy: copyToClipboard, copied: projectIdsCopied } = useClipboard({ copiedDuring: 2000 })
const copyingProjectIds = ref(false)
const copyProjectIdsError = ref<unknown>(null)
const resultsOffset = ref(0)
const resultsSort = ref<ProjectFlagRunResultSort>('project_id')
const resultSortOptions: ComboboxOption<ProjectFlagRunResultSort>[] = [
	{ value: 'project_id', label: t('default-order', '默认顺序') },
	{ value: 'project_name', label: t('project-name-ascending', '项目名称（A–Z）') },
	{ value: 'flag_count', label: t('flag-count-descending', '标记数（从多到少）') },
	{ value: 'submitted', label: t('submitted-newest', '提交时间（最新优先）') },
	{ value: 'created', label: t('created-newest', '创建时间（最新优先）') },
	{ value: 'updated', label: t('updated-newest', '更新时间（最新优先）') },
]
const runModal = useTemplateRef<InstanceType<typeof NewModal>>('runModal')
const deleteModal = useTemplateRef<InstanceType<typeof NewModal>>('deleteModal')
const runToDelete = ref<Run | null>(null)
const {
	mutate: deleteRun,
	isPending: isDeleting,
	error: deleteError,
	reset: resetDelete,
} = useMutation({
	mutationFn: (id: string) => api.deleteRun(id),
	retry: false,
	onSuccess: async (_, id) => {
		if (selectedSnapshot.value?.id === id) {
			runModal.value?.hide()
			closeRun()
		}
		runToDelete.value = null
		await nextTick()
		deleteModal.value?.hide()
		if (runs.value.length === 1 && offset.value > 0) offset.value -= PAGE_SIZE
		queryClient.removeQueries({ queryKey: ['moderation', 'project-flag', 'runs', id] })
		await queryClient.invalidateQueries({ queryKey: ['moderation', 'project-flag'] })
	},
})
const { data, isPending, isError, error, isFetching, refetch } = useQuery({
	queryKey: computed(() => [
		'moderation',
		'project-flag',
		'runs',
		{ limit: PAGE_SIZE + 1, offset: offset.value },
	]),
	queryFn: () => api.listRuns({ limit: PAGE_SIZE + 1, offset: offset.value }),
	refetchInterval: REFRESH_INTERVAL,
})
const runs = computed(() => data.value?.slice(0, PAGE_SIZE) ?? [])
const hasNextPage = computed(() => (data.value?.length ?? 0) > PAGE_SIZE)
const { data: runDetail, error: runDetailError } = useQuery({
	queryKey: computed(() => [
		'moderation',
		'project-flag',
		'runs',
		selectedSnapshot.value?.id,
		'detail',
	]),
	queryFn: () => {
		if (!selectedSnapshot.value) throw new Error('No run selected.')
		return api.getRun(selectedSnapshot.value.id)
	},
	enabled: computed(() => selectedSnapshot.value !== null),
	refetchInterval: REFRESH_INTERVAL,
})
const historyUnavailable = computed(() => runDetail.value === null)
const selectedRun = computed(
	() =>
		runDetail.value ??
		data.value?.find((run) => run.id === selectedSnapshot.value?.id) ??
		selectedSnapshot.value,
)
const alreadyDeployed = computed(
	() =>
		!!selectedRun.value?.ruleset_id &&
		deployment.value?.ruleset_id === selectedRun.value.ruleset_id,
)
const canDeploy = computed(
	() =>
		!!runDetail.value &&
		!historyUnavailable.value &&
		!runDetailError.value &&
		selectedRun.value?.status === 'completed' &&
		!!selectedRun.value.ruleset_id &&
		!alreadyDeployed.value &&
		!deploymentPending.value &&
		!deploymentError.value &&
		!isDeploying.value,
)

const {
	data: resultsData,
	isPending: resultsPending,
	isError: resultsError,
	error: resultsErrorValue,
	isFetching: resultsFetching,
	refetch: refetchResults,
} = useQuery({
	queryKey: computed(() => [
		'moderation',
		'project-flag',
		'runs',
		selectedRun.value?.id,
		'results',
		{
			limit: PAGE_SIZE,
			offset: resultsOffset.value,
			sort: resultsSort.value,
		},
	]),
	queryFn: () => {
		if (!selectedRun.value) throw new Error('No run selected.')
		return api.getRunResults(selectedRun.value.id, {
			limit: PAGE_SIZE,
			offset: resultsOffset.value,
			sort: resultsSort.value,
		})
	},
	enabled: computed(() => selectedRun.value !== null),
	refetchInterval: () =>
		selectedRun.value && !historyUnavailable.value && isRunning(selectedRun.value.status)
			? REFRESH_INTERVAL
			: false,
})
function formatProposedReviewOutcome(outcome: RunResult['proposed_review_outcome']): string {
	switch (outcome) {
		case 'approved':
			return t('would-approve', '预计通过')
		case 'withheld':
			return t('would-withhold', '预计暂缓')
		case 'rejected':
			return t('would-reject', '预计拒绝')
		case 'never_reviewed':
			return t('would-mark-never-reviewed', '预计标记为从未审核')
		case null:
			return t('no-proposed-review-outcome', '没有建议的审核结果（可能需要人工审核）')
	}
}

const resultRows = computed(
	() =>
		resultsData.value?.results.map((result) => ({
			...result,
			error:
				result.error?.replace(/^([A-Za-z0-9]+): /gm, (prefix, ruleId: string) => {
					const rule = result.rules[ruleId]
					return rule ? `${rule.name ?? t('deleted-rule', '已删除的规则')} (${ruleId}): ` : prefix
				}) ?? null,
			projectId: result.project.id,
			flags: result.effective_flags.map((flag) => ({
				flag,
				ruleName: flag.active
					? (Object.values(result.rules).find((rule) =>
							rule.flags.some((current) => current.key === flag.key),
						)?.name ?? t('deleted-rule', '已删除的规则'))
					: t('retained-evidence', '保留的证据'),
			})),
			diagnostics: Object.entries(result.rules)
				.filter(([, rule]) => rule.error !== null || rule.log.length > 0)
				.map(([ruleId, rule]) => ({ ruleId, rule })),
		})) ?? [],
)
const hasNextResults = computed(
	() => resultsOffset.value + PAGE_SIZE < (resultsData.value?.total ?? 0),
)
watch(resultsSort, () => {
	resultsOffset.value = 0
})
const columns = [
	{ key: 'id', label: t('run-id', '扫描记录 ID') },
	{ key: 'started_at', label: t('started-at', '开始时间') },
	{ key: 'started_by', label: t('started-by', '发起人') },
	{ key: 'status', label: t('status', '状态') },
	{ key: 'total_projects', label: t('originally-queued', '最初排队项目数') },
	{ key: 'num_scanned', label: t('completed', '已完成') },
	{ key: 'num_flagged', label: t('flagged', '已标记项目') },
	{ key: 'num_no_flags', label: t('no-flags', '无标记') },
	{ key: 'num_errors', label: t('errors', '错误') },
	{ key: 'num_skipped', label: t('skipped', '已跳过') },
	{ key: 'view', label: t('actions', '操作'), cellClass: 'whitespace-nowrap' },
]

watch(
	() => selectedRun.value?.status,
	(status, previousStatus) => {
		if (status && !isRunning(status) && previousStatus && isRunning(previousStatus))
			refetchResults()
	},
)

defineExpose({ openStartRun, isStarting, numScanning, numWorkers })

function openStartRun() {
	resetStartRun()
	startMode.value = 'all'
	projectIdsInput.value = ''
	startRunModal.value?.show()
}

function submitStartRun() {
	if (isStarting.value || !canStartRun.value) return
	startRun(startMode.value === 'all' ? [] : projectIdInputs.value)
}

function confirmDelete(run: Run) {
	resetDelete()
	runToDelete.value = run
	deleteModal.value?.show()
}

function closeDelete() {
	runToDelete.value = null
	resetDelete()
}

function cancelDeploy() {
	confirmingDeploy.value = false
	resetDeploy()
}

async function copyProjectIds() {
	const run = selectedRun.value
	if (!run || copyingProjectIds.value) return
	const runId = run.id
	copyingProjectIds.value = true
	copyProjectIdsError.value = null
	try {
		const ids: string[] = []
		const pageSize = 200
		let offset = 0
		while (true) {
			const page = await api.getRunResults(runId, { limit: pageSize, offset })
			ids.push(...page.results.map((result) => result.project.id))
			offset += page.results.length
			if (page.results.length === 0 || offset >= page.total) break
		}
		await copyToClipboard([...new Set(ids)].join('\n'))
	} catch (error) {
		copyProjectIdsError.value = error
	} finally {
		copyingProjectIds.value = false
	}
}

function openRun(run: Run) {
	cancelDeploy()
	selectedSnapshot.value = run
	resultsOffset.value = 0
	runModal.value?.show()
}

function closeRun() {
	cancelDeploy()
	selectedSnapshot.value = null
	resultsOffset.value = 0
}

function isRunning(status: Run['status']) {
	return typeof status === 'object' && 'running' in status
}

function formatStatus(status: Run['status']) {
	if (typeof status === 'object') {
		return t('running-queued', '运行中（{count} 个待处理）', {
			count: status.running.num_queued.toLocaleString('zh-CN'),
		})
	}
	const labels = {
		completed: t('completed', '已完成'),
		failed: t('failed', '失败'),
		canceled: t('canceled', '已取消'),
		terminated: t('terminated', '已终止'),
		timed_out: t('timed-out', '已超时'),
		continued_as_new: t('continued-as-new', '已作为新任务继续'),
		unknown: t('unknown', '未知'),
	}
	return labels[status]
}

function formatDate(value: string | null) {
	return value === null
		? '—'
		: new Date(value).toLocaleString('zh-CN', { timeZone: 'UTC', timeZoneName: 'short' })
}

function json(value: unknown) {
	return JSON.stringify(value, null, 2)
}

function errorMessage(value: unknown) {
	return value instanceof Error ? value.message : t('please-try-again', '请重试。')
}
</script>

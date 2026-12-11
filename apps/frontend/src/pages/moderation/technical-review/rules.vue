<template>
	<NewModal ref="ruleModal" :header="modalTitle" :on-hide="handleRuleModalHide">
		<form class="flex w-[48rem] max-w-full flex-col gap-3" @submit.prevent="saveRule">
			<label class="font-semibold text-contrast" for="rule-name">
				{{ t('rule-name', '规则名称') }}
			</label>
			<Input
				id="rule-name"
				v-model="form.name"
				type="text"
				:maxlength="256"
				:placeholder="t('safe-bootstrap-example', '已知安全的混淆启动器')"
			/>

			<label class="font-semibold text-contrast" for="rule-priority">
				{{ t('priority', '优先级') }}
			</label>
			<Input
				id="rule-priority"
				v-model="form.priority"
				type="number"
				:min="-2147483648"
				:max="2147483647"
				:step="1"
			/>
			<p class="m-0 text-sm text-secondary">
				{{ t('priority-description', '优先级较高的规则先执行。优先级相同时，按创建顺序执行。') }}
			</p>

			<div class="flex flex-col gap-1">
				<label class="font-semibold text-contrast">{{ t('issue-types', '问题类型') }}</label>
				<p class="m-0 text-sm text-secondary">
					{{ t('issue-types-description', '选择此规则要检查的问题类型。留空则检查所有问题类型。') }}
				</p>
				<MultiSelect
					v-model="form.onIssueTypes"
					:options="issueTypeOptions"
					:disabled="isLoadingIssueTypes"
					:placeholder="
						isLoadingIssueTypes
							? t('loading-issue-types', '正在加载问题类型……')
							: t('all-issue-types', '所有问题类型')
					"
					:no-options-message="
						hasIssueTypeSchemaError
							? t('issue-types-unavailable', '无法加载问题类型')
							: t('no-issue-types', '没有可用的问题类型')
					"
					:search-placeholder="t('search-issue-types', '搜索问题类型……')"
					searchable
					fuzzy-search
					clearable
					:max-tag-rows="2"
				/>
				<div v-if="hasIssueTypeSchemaError" class="flex items-center justify-between gap-2">
					<p class="m-0 text-sm text-red">
						{{ t('issue-types-load-error', '无法加载可用的问题类型。') }}
					</p>
					<Button size="sm" :disabled="isFetchingIssueTypes" @click="refetchIssueTypes()">
						<LoaderCircleIcon v-if="isFetchingIssueTypes" class="animate-spin" />
						{{ t('retry', '重试') }}
					</Button>
				</div>
			</div>

			<label class="font-semibold text-contrast" for="rule-expression">
				{{ t('cel-expression', 'CEL 表达式') }}
			</label>
			<div
				class="relative overflow-hidden rounded-[20px] border border-solid border-surface-4 shadow-sm"
			>
				<component
					:is="editorComponent"
					v-if="editorComponent"
					id="rule-expression"
					:value="form.rule"
					lang="javascript"
					theme="modrinth"
					:print-margin="false"
					:options="RULE_EDITOR_OPTIONS"
					:style="{ height: '16rem', fontSize: '0.875rem' }"
					class="ace-modrinth rounded-[20px]"
					@init="onRuleEditorInit"
					@update:value="handleRuleInput"
				/>
				<div v-else class="flex h-64 items-center justify-center bg-bg-raised">
					<LoaderCircleIcon class="size-8 animate-spin text-secondary" />
				</div>
			</div>
			<div
				v-if="ruleTestError"
				role="alert"
				class="border-red/40 max-h-64 overflow-auto rounded-lg border bg-highlight-red p-3 text-red"
			>
				<code class="rule-test-error">
					<span>{{ ruleTestError.summary }}</span>
					<span
						v-for="(detail, index) in ruleTestError.details"
						:key="index"
						class="rule-test-error-detail"
					>
						{{ detail }}
					</span>
				</code>
			</div>
			<a
				class="flex w-fit items-center gap-1 text-sm text-link"
				href="https://cel.dev/reference/api-reference"
				target="_blank"
				rel="noopener noreferrer"
			>
				<BookOpenIcon class="size-4" />
				{{ t('cel-api-reference', 'CEL API 参考') }}
			</a>

			<details class="rounded-xl border border-divider bg-bg-raised p-3">
				<summary class="cursor-pointer font-semibold text-contrast">
					{{ t('input-output-schema', '输入与输出架构') }}
				</summary>
				<div v-if="isLoadingRuleSchema" class="mt-3 flex items-center gap-2 text-secondary">
					<LoaderCircleIcon class="size-4 animate-spin" />
					{{ t('loading-schema', '正在加载架构……') }}
				</div>
				<p v-else-if="ruleSchemaError" class="m-0 mt-3 text-sm text-red">
					{{ ruleSchemaError }}
				</p>
				<div v-else class="mt-3 grid gap-3 md:grid-cols-2">
					<div class="min-w-0">
						<p class="m-0 mb-2 text-xs font-semibold uppercase tracking-wide text-secondary">
							{{ t('context', '上下文') }}
						</p>
						<pre
							class="m-0 overflow-x-auto rounded-lg bg-surface-1 p-3 text-xs leading-relaxed text-contrast"
						><code>{{ ruleInputSchemaText }}</code></pre>
					</div>
					<div class="min-w-0">
						<p class="m-0 mb-2 text-xs font-semibold uppercase tracking-wide text-secondary">
							{{ t('output', '输出') }}
						</p>
						<pre
							class="m-0 overflow-x-auto rounded-lg bg-surface-1 p-3 text-xs leading-relaxed text-contrast"
						><code>{{ ruleOutputSchemaText }}</code></pre>
						<p class="m-0 mb-2 mt-3 text-xs font-semibold uppercase tracking-wide text-secondary">
							{{ t('extensions', '扩展函数') }}
						</p>
						<ul class="m-0 mb-3 list-disc pl-5 text-sm text-secondary">
							<li>
								<a
									class="text-link"
									href="https://cel.dev/reference/api-reference#general_string_functions"
									target="_blank"
									rel="noopener noreferrer"
								>
									{{ t('regex', '正则表达式') }}
								</a>
							</li>
							<li>
								<code>or_null(field)</code
								>{{ t('or-null-description', '：字段存在时返回其值，否则返回') }}
								<code>null</code>。
							</li>
							<li>
								<a
									class="text-link"
									href="https://docs.rs/url/latest/url/struct.Url.html"
									target="_blank"
									rel="noopener noreferrer"
								>
									{{ t('url-parsing', 'URL 解析') }}
								</a>
								{{ t('url-parse-with', '；使用') }} <code>url.parse(string)</code>
								{{ t('url-parse-and', '和') }}
								<code>url.is_valid(string)</code>
								<div class="mt-1 text-xs">
									{{ t('parsed-url-fields', '解析后的 URL 包含以下字段：') }}
									<code>href</code>、<code>scheme</code>、<code>host</code>、
									<code>domain</code>、<code>port</code>、<code>path</code>、
									<code>path_segments</code>、<code>query</code>、<code>query_pairs</code>、
									<code>fragment</code>{{ t('parsed-url-extra-fields', '、凭据和源字段。') }}
								</div>
							</li>
						</ul>
						<pre
							class="m-0 overflow-x-auto rounded-lg bg-surface-1 p-3 text-xs leading-relaxed text-contrast"
						><code>#define ISSUE_TYPE "OBFUSCATED_NAMES"
#bind IS_MATCH trace.issue_type == ISSUE_TYPE

IS_MATCH ? "low" : null</code></pre>
					</div>
				</div>
			</details>

			<section class="mt-2 flex flex-col gap-3">
				<div
					v-if="isTestTraceIssueTypeExcluded"
					role="alert"
					class="border-orange/40 flex items-start gap-2 rounded-lg border bg-highlight-orange p-3 text-orange"
				>
					<TriangleAlertIcon class="mt-0.5 size-5 shrink-0" />
					<p class="m-0 text-sm">
						{{
							t(
								'test-trace-type-not-selected',
								'测试追踪的问题类型 {type} 未被此规则选中。CEL 表达式仍会在此预览中执行，但扫描时不会针对该类型运行此规则。',
								{ type: activeTestTraceIssueType || '（空）' },
							)
						}}
					</p>
				</div>

				<div class="flex items-center justify-between gap-3">
					<div>
						<h3 class="m-0 text-base font-bold text-contrast">
							{{ t('test-trace', '测试追踪') }}
						</h3>
						<p class="m-0 text-sm text-secondary">
							{{ t('test-trace-description', '修改追踪详情以测试当前表达式。') }}
						</p>
					</div>
					<LoaderCircleIcon v-if="isTestingRule" class="size-5 animate-spin text-secondary" />
				</div>

				<div class="grid items-stretch gap-3 md:grid-cols-[minmax(0,2fr)_auto_minmax(0,1fr)]">
					<article class="universal-card flex min-w-0 flex-col gap-3">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<p class="m-0 text-xs font-semibold uppercase tracking-wide text-secondary">
								{{ t('trace-details', '追踪详情') }}
							</p>
							<Tabs
								:value="testTraceMode"
								:tabs="TEST_TRACE_TABS"
								:aria-label="t('test-trace-input-format', '测试追踪输入格式')"
								@update:value="testTraceMode = $event as TestTraceMode"
							/>
						</div>
						<template v-if="testTraceMode === 'fields'">
							<div class="grid gap-3 sm:grid-cols-2">
								<label class="flex min-w-0 flex-col gap-1 text-sm font-semibold text-contrast">
									{{ t('trace-key', '追踪键') }}
									<Input v-model="testTraceForm.key" placeholder="unique-trace-key" />
								</label>
								<label class="flex min-w-0 flex-col gap-1 text-sm font-semibold text-contrast">
									{{ t('issue-type', '问题类型') }}
									<Input v-model="testTraceForm.issueType" placeholder="OBFUSCATED_NAMES" />
								</label>
								<label class="flex min-w-0 flex-col gap-1 text-sm font-semibold text-contrast">
									{{ t('severity', '严重程度') }}
									<select
										v-model="testTraceForm.severity"
										class="h-9 w-full rounded-xl border-none bg-surface-4 px-3 font-medium capitalize text-primary outline-none focus:ring-4 focus:ring-brand-shadow"
									>
										<option v-for="severity in TRACE_SEVERITIES" :key="severity" :value="severity">
											{{ severityLabel(severity) }}
										</option>
									</select>
								</label>
								<label class="flex min-w-0 flex-col gap-1 text-sm font-semibold text-contrast">
									{{ t('jar-file', 'JAR 文件') }}
									<Input v-model="testTraceForm.jar" placeholder="META-INF/jars/embedded.jar" />
								</label>
							</div>
							<label class="flex min-w-0 flex-col gap-1 text-sm font-semibold text-contrast">
								{{ t('file-path', '文件路径') }}
								<Input v-model="testTraceForm.filePath" placeholder="com/example/Bootstrap.class" />
							</label>
							<label class="flex min-w-0 flex-col gap-1 text-sm font-semibold text-contrast">
								{{ t('trace-data-json', '数据（JSON）') }}
								<Textarea
									v-model="testTraceForm.data"
									:rows="4"
									resize="vertical"
									input-class="font-mono text-sm"
									:error="Boolean(traceDataError)"
								/>
							</label>
							<p v-if="traceDataError" class="m-0 text-sm text-red">
								{{ traceDataError }}
							</p>
						</template>
						<template v-else>
							<p class="m-0 text-sm text-secondary">
								{{
									t('paste-cel-json-description', '粘贴通过“复制 CEL”按钮生成的完整 JSON 对象。')
								}}
							</p>
							<Textarea
								v-model="rawTestTraceInput"
								:rows="16"
								:placeholder="t('paste-cel-json', '粘贴 CEL JSON……')"
								resize="vertical"
								input-class="font-mono text-sm"
								:error="Boolean(rawTestTraceError)"
							/>
							<p v-if="rawTestTraceError" class="m-0 text-sm text-red">
								{{ rawTestTraceError }}
							</p>
						</template>
					</article>

					<div
						class="flex items-center justify-center text-2xl font-bold text-secondary max-md:rotate-90"
						aria-hidden="true"
					>
						→
					</div>

					<article class="universal-card flex min-w-0 flex-col gap-3">
						<p class="m-0 text-xs font-semibold uppercase tracking-wide text-secondary">
							{{ t('rule-result', '规则结果') }}
						</p>
						<div v-if="isTestingRule" class="flex items-center gap-2 text-secondary">
							<LoaderCircleIcon class="size-5 animate-spin" />
							<span>{{ t('evaluating', '正在计算……') }}</span>
						</div>
						<p
							v-else-if="isTestTraceInputMissing || testTraceInputError || ruleTestError"
							class="m-0 text-sm text-secondary"
						>
							{{ t('preview-unavailable', '无法预览。') }}
						</p>
						<div
							v-else-if="testTracePreview.effectiveSeverity === 'hidden'"
							class="flex items-center gap-2 text-secondary"
						>
							<EyeOffIcon class="size-5" />
							<strong class="text-contrast">{{ t('hidden-from-reports', '在举报中隐藏') }}</strong>
						</div>
						<div v-else-if="!testTracePreview.effect" class="flex flex-col gap-2">
							<strong class="text-contrast">{{ t('no-match', '不匹配') }}</strong>
							<p class="m-0 text-sm text-secondary">{{ testTracePreview.summary }}</p>
						</div>
						<template v-else>
							<div class="flex flex-wrap items-center gap-2">
								<span
									class="rounded-full border px-2 py-0.5 text-xs font-semibold capitalize"
									:class="getSeverityBadgeColor(testTracePreview.effectiveSeverity)"
								>
									{{ severityLabel(testTracePreview.effectiveSeverity) }}
								</span>
								<strong class="break-all text-contrast">{{ activeTestTraceIssueType }}</strong>
							</div>
							<p class="m-0 text-sm text-secondary">{{ testTracePreview.summary }}</p>
						</template>
					</article>
				</div>
			</section>

			<div class="flex justify-end gap-2">
				<Button @click="closeRuleModal">{{ t('cancel', '取消') }}</Button>
				<Button type="colored" color="brand" native-type="submit" :disabled="isSaving">
					{{ isSaving ? t('saving', '保存中……') : t('save-rule', '保存规则') }}
				</Button>
			</div>
		</form>
	</NewModal>

	<ConfirmModal
		ref="deleteModal"
		:title="t('delete-rule-title', '删除规则“{name}”？', { name: ruleToDelete?.name ?? '规则' })"
		:description="
			t('delete-rule-description', '下次扫描时将不再包含此规则。在此之前，现有影响仍会生效。')
		"
		:markdown="false"
		:proceed-label="t('delete-rule', '删除规则')"
		@proceed="deleteRule"
	/>
	<ConfirmModal
		ref="scanModal"
		:title="t('full-scan-title', '运行完整的 Delphi 规则扫描？')"
		:description="
			t(
				'full-scan-description',
				'系统将使用当前规则检查所有已存储的问题详情。除非整个扫描成功，否则现有影响会继续生效。',
			)
		"
		:markdown="false"
		:proceed-label="t('run-full-scan', '运行完整扫描')"
		@proceed="runFullScan"
	/>

	<div class="flex flex-col gap-6">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="flex items-center gap-3">
				<div>
					<h1 class="m-0 text-2xl font-bold text-contrast">
						{{ t('delphi-rules', 'Delphi 规则') }}
					</h1>
					<p class="m-0 text-secondary">
						{{ t('delphi-rules-description', '转换或隐藏 Delphi 问题追踪。') }}
					</p>
				</div>
			</div>

			<div class="flex flex-wrap gap-2">
				<Button :disabled="isScanning" @click="scanModal?.show()">
					<PlayIcon />
					{{ isScanning ? t('scanning', '扫描中……') : t('run-full-scan', '运行完整扫描') }}
				</Button>
				<Button type="colored" color="brand" :disabled="isScanning" @click="openCreateModal">
					<PlusIcon />
					{{ t('create-rule', '创建规则') }}
				</Button>
			</div>
		</div>

		<section v-if="isScanning" class="universal-card flex flex-col gap-3 tabular-nums">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2 class="m-0 text-base font-bold text-contrast">
					{{ t('scanning-rule-effects', '正在扫描 Delphi 规则效果') }}
				</h2>
				<span v-if="scanProgress" class="text-sm font-semibold capitalize text-secondary">
					{{
						t('scan-revision', '{phase} · 修订版 {revision}', {
							phase: scanPhaseLabel(scanProgress.phase),
							revision: scanProgress.revision,
						})
					}}
				</span>
			</div>
			<ProgressBar
				:progress="scanProgress?.scanned ?? 0"
				:max="Math.max(scanProgress?.total ?? 0, 1)"
				:waiting="!scanProgress || (scanProgress.total === 0 && scanProgress.phase !== 'complete')"
				:label="scanProgressLabel"
				:show-progress="scanProgress !== null"
				:animated="false"
				label-class="min-w-0 text-sm text-secondary"
				full-width
			/>
		</section>

		<div v-if="isLoading" class="universal-card flex h-32 items-center justify-center">
			<LoaderCircleIcon class="size-8 animate-spin text-secondary" />
		</div>
		<div v-else-if="loadFailed" class="universal-card flex flex-col items-center gap-3 py-8">
			<p class="m-0 text-secondary">{{ t('load-rules-error', '加载 Delphi 规则失败。') }}</p>
			<Button @click="loadRules">{{ t('retry', '重试') }}</Button>
		</div>
		<EmptyState
			v-else-if="rules.length === 0"
			type="no-search-result"
			:heading="t('no-delphi-rules', '暂无 Delphi 规则')"
			:description="t('create-rule-description', '创建规则以转换匹配的问题追踪。')"
		/>
		<div v-else class="flex flex-col gap-3">
			<article
				v-for="rule in rules"
				:key="rule.id"
				class="universal-card relative flex flex-col gap-3 overflow-hidden"
			>
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div>
						<h2 class="m-0 text-lg font-bold text-contrast">{{ rule.name }}</h2>
						<div class="mt-1 flex items-center gap-2 text-sm text-secondary">
							<span>{{ t('priority', '优先级') }} {{ rule.priority }}</span>
							<span aria-hidden="true">·</span>
							<span
								class="rounded-full border px-2 py-0.5 text-xs font-semibold"
								:class="
									isRuleLive(rule)
										? 'border-green/60 bg-highlight-green text-green'
										: 'border-orange/60 bg-highlight-orange text-orange'
								"
							>
								{{ isRuleLive(rule) ? t('live', '线上生效') : t('outdated', '已过期') }}
							</span>
						</div>
						<div class="mt-2 flex flex-wrap items-center gap-1.5">
							<span class="text-xs font-semibold text-secondary">
								{{ t('applies-to', '适用范围') }}
							</span>
							<TagItem v-if="rule.on_issue_types.length === 0">
								{{ t('all-issue-types', '所有问题类型') }}
							</TagItem>
							<template v-else>
								<TagItem v-for="issueType in rule.on_issue_types" :key="issueType">
									{{ issueType }}
								</TagItem>
							</template>
						</div>
					</div>
					<div class="flex gap-2">
						<Button :disabled="isScanning" @click="openEditModal(rule)">
							<EditIcon />
							{{ t('edit', '编辑') }}
						</Button>
						<Button
							type="colored"
							color="red"
							:disabled="isScanning"
							@click="openDeleteModal(rule)"
						>
							<TrashIcon />
							{{ t('delete', '删除') }}
						</Button>
					</div>
				</div>
				<pre
					class="m-0 overflow-x-auto rounded-lg bg-bg-raised p-3 text-sm"
				><code>{{ rule.rule }}</code></pre>

				<section class="flex flex-col gap-2">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<h3 class="m-0 text-sm font-semibold text-contrast">
							{{
								t('affected-details-count', '受影响的详情（{count}）', {
									count: getAffectedDetailsTotal(rule).toLocaleString('zh-CN'),
								})
							}}
						</h3>
						<label class="flex cursor-pointer items-center gap-2 text-sm text-secondary">
							{{ t('processing-projects-only', '仅显示处理中项目') }}
							<Toggle
								:model-value="isShowingProcessingAffectedDetailsOnly(rule)"
								:disabled="loadingAffectedRuleIds.has(rule.id)"
								small
								@update:model-value="setProcessingAffectedDetailsOnly(rule, $event ?? false)"
							/>
						</label>
					</div>
					<p v-if="getAffectedDetailsTotal(rule) === 0" class="m-0 text-sm text-secondary">
						{{ t('no-affected-details', '当前修订版没有受影响的详情。') }}
					</p>
					<div v-else class="flex flex-col gap-2">
						<div
							v-for="detail in getVisibleRuleDetails(rule)"
							:key="detail.detail_id"
							class="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-divider bg-bg-raised px-3 py-2"
						>
							<div class="min-w-0">
								<div class="mb-1 flex min-w-0 items-center gap-1.5 text-sm">
									<NuxtLink
										v-if="detail.project_id"
										:to="getProjectLink(detail)"
										class="flex min-w-0 items-center gap-1.5 font-semibold text-contrast hover:underline"
									>
										<Avatar
											:src="detail.project_icon_url"
											:alt="detail.project_name ?? ''"
											size="xs"
											no-shadow
										/>
										<span class="truncate">{{ detail.project_name ?? detail.project_id }}</span>
									</NuxtLink>
									<span v-else class="text-secondary">
										{{ t('unattached-trace', '未关联项目的追踪') }}
									</span>
									<template v-if="detail.project_id && detail.version_id">
										<span class="shrink-0 text-secondary" aria-hidden="true">·</span>
										<NuxtLink
											:to="getVersionLink(detail)"
											class="truncate text-secondary hover:underline"
										>
											{{ detail.version_name ?? detail.version_number ?? detail.version_id }}
										</NuxtLink>
									</template>
								</div>
								<div class="flex min-w-0 flex-wrap items-center gap-2">
									<span
										v-if="detail.severity !== 'hidden'"
										class="rounded-full border px-2 py-0.5 text-xs font-semibold capitalize"
										:class="getSeverityBadgeColor(detail.severity)"
									>
										{{ severityLabel(detail.severity) }}
									</span>
									<span v-else class="flex items-center gap-1 text-xs font-semibold text-secondary">
										<EyeOffIcon class="size-4" />
										{{ t('hidden', '已隐藏') }}
									</span>
									<strong class="truncate text-sm text-contrast">{{ detail.issue_type }}</strong>
								</div>
								<p
									class="m-0 mt-0.5 flex min-w-0 items-center gap-1 font-mono text-xs text-secondary"
								>
									<IssueDetailPath
										:segments="[detail.jar, detail.file_path]"
										hide-base-mrpack
										truncate
									/>
								</p>
							</div>
							<ButtonLink v-if="detail.project_id" :to="getAffectedDetailLink(detail)">
								<ExternalIcon />
								{{ t('view', '查看') }}
							</ButtonLink>
							<Button v-else disabled :title="t('trace-not-attached', '此追踪尚未关联到项目')">
								<ExternalIcon />
								{{ t('view', '查看') }}
							</Button>
						</div>

						<div
							v-if="getAffectedDetailsPageCount(rule) > 1"
							class="mt-1 flex flex-wrap items-center justify-between gap-2"
						>
							<p class="m-0 flex items-center gap-2 text-sm text-secondary">
								<LoaderCircleIcon
									v-if="loadingAffectedRuleIds.has(rule.id)"
									class="size-4 animate-spin"
								/>
								{{
									t('affected-details-range', '正在显示 {start}–{end} 条，共 {total} 条', {
										start: getAffectedDetailsPageStart(rule).toLocaleString('zh-CN'),
										end: getAffectedDetailsPageEnd(rule).toLocaleString('zh-CN'),
										total: getAffectedDetailsTotal(rule).toLocaleString('zh-CN'),
									})
								}}
							</p>
							<Pagination
								:page="getAffectedDetailsPage(rule)"
								:count="getAffectedDetailsPageCount(rule)"
								@switch-page="switchAffectedDetailsPage(rule, $event)"
							/>
						</div>
					</div>
				</section>
			</article>
		</div>
	</div>
</template>

<script setup lang="ts">
import { type Labrinth, ModrinthServerError, SseParser } from '@modrinth/api-client'
import {
	BookOpenIcon,
	EditIcon,
	ExternalIcon,
	EyeOffIcon,
	LoaderCircleIcon,
	PlayIcon,
	PlusIcon,
	TrashIcon,
	TriangleAlertIcon,
} from '@modrinth/assets'
import {
	Avatar,
	Button,
	ButtonLink,
	ConfirmModal,
	EmptyState,
	injectModrinthClient,
	injectNotificationManager,
	Input,
	MultiSelect,
	NewModal,
	Pagination,
	ProgressBar,
	Tabs,
	type TabsTab,
	TagItem,
	Textarea,
	Toggle,
} from '@modrinth/ui'
import { useQuery } from '@tanstack/vue-query'
import { useDebounceFn } from '@vueuse/core'
import type { Ace } from 'ace-builds'
import type { Component } from 'vue'

import IssueDetailPath from '~/components/ui/moderation/IssueDetailPath.vue'
import { useModerationChinese } from '~/composables/moderation-chinese'

const t = useModerationChinese()
const DEFAULT_RULE = `#define ISSUE_TYPE "OBFUSCATED_NAMES"

trace.issue_type == ISSUE_TYPE
	? "low"
	: null`

const CEL_LANGUAGE_COMPLETIONS: Ace.Completion[] = [
	...['true', 'false', 'null', 'in'].map((value) => ({
		value,
		score: 900,
		meta: 'keyword',
	})),
	{ caption: 'has()', snippet: 'has(${1:field})', score: 850, meta: 'macro' },
	{ caption: 'size()', snippet: 'size(${1:value})', score: 850, meta: 'function' },
	{ caption: 'string()', snippet: 'string(${1:value})', score: 850, meta: 'function' },
	{ caption: 'int()', snippet: 'int(${1:value})', score: 850, meta: 'function' },
	{ caption: 'or_null()', snippet: 'or_null(${1:field})', score: 850, meta: 'function' },
	{ caption: 'url.parse()', snippet: 'url.parse("${1:url}")', score: 850, meta: 'URL' },
	{ caption: 'url.is_valid()', snippet: 'url.is_valid("${1:url}")', score: 850, meta: 'URL' },
	{ caption: '#define', snippet: '#define ${1:NAME} ${2:value}', score: 800, meta: 'preprocessor' },
	{
		caption: '#bind',
		snippet: '#bind ${1:NAME} ${2:expression}',
		score: 800,
		meta: 'preprocessor',
	},
]
const CEL_MEMBER_COMPLETIONS: Ace.Completion[] = [
	{ caption: 'contains()', snippet: 'contains("${1:value}")', score: 800, meta: 'string' },
	{ caption: 'startsWith()', snippet: 'startsWith("${1:prefix}")', score: 800, meta: 'string' },
	{ caption: 'endsWith()', snippet: 'endsWith("${1:suffix}")', score: 800, meta: 'string' },
	{ caption: 'matches()', snippet: 'matches("${1:pattern}")', score: 800, meta: 'regex' },
	{ caption: 'all()', snippet: 'all(${1:item}, ${2:predicate})', score: 750, meta: 'list macro' },
	{
		caption: 'exists()',
		snippet: 'exists(${1:item}, ${2:predicate})',
		score: 750,
		meta: 'list macro',
	},
	{
		caption: 'exists_one()',
		snippet: 'exists_one(${1:item}, ${2:predicate})',
		score: 750,
		meta: 'list macro',
	},
	{
		caption: 'filter()',
		snippet: 'filter(${1:item}, ${2:predicate})',
		score: 750,
		meta: 'list macro',
	},
	{ caption: 'map()', snippet: 'map(${1:item}, ${2:expression})', score: 750, meta: 'list macro' },
]
const CEL_COMPLETER: Ace.Completer = {
	id: 'delphi-cel',
	triggerCharacters: ['.'],
	getCompletions(_editor, session, position, prefix, callback) {
		const beforePrefix = session
			.getLine(position.row)
			.slice(0, Math.max(0, position.column - prefix.length))
		const receiver = beforePrefix.match(/([A-Za-z_][\w.]*)\.$/)?.[1]
		if (!receiver) {
			callback(null, [...getCelSchemaCompletions(), ...CEL_LANGUAGE_COMPLETIONS])
			return
		}

		const schemaCompletions = getCelSchemaCompletions(receiver)
		if (schemaCompletions.length > 0) {
			callback(null, schemaCompletions)
			return
		}

		callback(null, CEL_MEMBER_COMPLETIONS)
	},
}
const RULE_EDITOR_OPTIONS: Partial<Ace.EditorOptions> = {
	useWorker: false,
	tabSize: 2,
	useSoftTabs: true,
	enableBasicAutocompletion: [CEL_COMPLETER],
	enableLiveAutocompletion: [CEL_COMPLETER],
	liveAutocompletionDelay: 150,
	liveAutocompletionThreshold: 1,
	enableSnippets: true,
}

type RuleTestError = {
	summary: string
	details: string[]
}

type TestTraceForm = {
	key: string
	issueType: string
	severity: Labrinth.TechReview.Internal.DelphiSeverity
	jar: string
	filePath: string
	data: string
}

type TestTraceMode = 'fields' | 'json'

const TEST_TRACE_TABS: TabsTab[] = [
	{ label: t('trace-fields-tab', '字段'), value: 'fields' },
	{ label: t('trace-json-tab', '原始 CEL JSON'), value: 'json' },
]

const TRACE_SEVERITIES: Labrinth.TechReview.Internal.DelphiSeverity[] = [
	'low',
	'medium',
	'high',
	'severe',
	'malware',
	'hidden',
]

const TEST_INPUT_METADATA: Omit<Labrinth.TechReview.Internal.RuleInput, 'trace' | 'file_traces'> = {
	schema_version: 1,
	scan: {
		delphi_version: 17,
	},
	artifact: {
		size: 412_892,
		hashes: {
			sha1: '0123456789abcdef',
			sha512: 'fedcba9876543210',
		},
	},
	project: {
		id: 'example-project',
		types: ['mod'],
	},
	version: {
		id: 'example-version',
		loaders: ['fabric'],
	},
	file: {
		id: 'example-file',
	},
}

function createTestTraceForm(): TestTraceForm {
	return {
		key: 'known-safe:obfuscated-bootstrap',
		issueType: 'OBFUSCATED_NAMES',
		severity: 'high',
		jar: 'META-INF/jars/embedded.jar',
		filePath: 'com/example/Bootstrap.class',
		data: JSON.stringify(
			{
				confidence: 0.97,
				symbol_count: 42,
			},
			null,
			2,
		),
	}
}

useHead({ title: t('delphi-rules-title', 'Delphi 规则 - Moningm') })

const client = injectModrinthClient()
const { addNotification } = injectNotificationManager()
const ruleModal = useTemplateRef<InstanceType<typeof NewModal>>('ruleModal')
const deleteModal = useTemplateRef<InstanceType<typeof ConfirmModal>>('deleteModal')
const scanModal = useTemplateRef<InstanceType<typeof ConfirmModal>>('scanModal')
const editorComponent = shallowRef<Component | null>(null)
const ruleEditorInstance = shallowRef<Ace.Editor | null>(null)

const rules = ref<Labrinth.TechReview.Internal.DelphiRule[]>([])
const isLoading = ref(true)
const isSaving = ref(false)
const isScanning = ref(false)
const isTestingRule = ref(false)
const isLoadingRuleSchema = ref(false)
const isRuleModalOpen = ref(false)
const loadFailed = ref(false)
const ruleSchemaError = ref<string | null>(null)
const ruleSchema = ref<Labrinth.TechReview.Internal.DelphiRuleSchemaResponse | null>(null)
const editingRuleId = ref<number | null>(null)
const ruleToDelete = ref<Labrinth.TechReview.Internal.DelphiRule | null>(null)
const ruleTestEffects = ref<Array<Labrinth.TechReview.Internal.DelphiRuleEffect | null>>([])
const ruleTestError = ref<RuleTestError | null>(null)
const traceDataError = ref<string | null>(null)
const testTraceMode = ref<TestTraceMode>('fields')
const rawTestTraceInput = ref('')
const scanProgress = ref<Labrinth.TechReview.Internal.DelphiRuleScanEvent | null>(null)
const scanEstimatedSecondsRemaining = ref<number | null>(null)
const scanProgressSamples: Array<{ scanned: number; recordedAt: number }> = []
const affectedDetailsPages = reactive(
	new Map<
		number,
		{
			page: number
			total: number
			details: Labrinth.TechReview.Internal.DelphiRuleAffectedDetail[]
		}
	>(),
)
const loadingAffectedRuleIds = reactive(new Set<number>())
const processingOnlyAffectedRuleIds = reactive(new Set<number>())
const AFFECTED_DETAILS_PAGE_SIZE = 3
const SCAN_RATE_SAMPLE_COUNT = 8
const form = reactive({
	name: '',
	priority: 0 as number | undefined,
	rule: DEFAULT_RULE,
	onIssueTypes: [] as string[],
})
const testTraceForm = reactive(createTestTraceForm())
let ruleTestRequestId = 0
let scanAbortController: AbortController | null = null

onMounted(async () => {
	const [{ VAceEditor }] = await Promise.all([
		import('vue3-ace-editor'),
		import('@modrinth/ui/src/utils/ace-theme.ts'),
	])
	await import('ace-builds/src-noconflict/ext-language_tools')
	editorComponent.value = VAceEditor
})

const modalTitle = computed(() =>
	editingRuleId.value === null ? t('create-rule', '创建规则') : t('edit-rule', '编辑规则'),
)
const scanEstimatedTimeRemaining = computed(() => {
	const seconds = scanEstimatedSecondsRemaining.value
	if (seconds === null) return null

	if (seconds < 60) {
		const roundedSeconds = Math.max(1, Math.ceil(seconds))
		return t('seconds-remaining', '剩余约 {count} 秒', { count: roundedSeconds })
	}

	const minutes = Math.ceil(seconds / 60)
	if (minutes < 60) return t('minutes-remaining', '剩余约 {count} 分钟', { count: minutes })

	const hours = Math.floor(minutes / 60)
	const remainingMinutes = minutes % 60
	return remainingMinutes === 0
		? t('hours-remaining', '剩余约 {count} 小时', { count: hours })
		: t('hours-minutes-remaining', '剩余约 {hours} 小时 {minutes} 分钟', {
				hours,
				minutes: remainingMinutes,
			})
})
const scanProgressLabel = computed(() => {
	const progress = scanProgress.value
	if (!progress) return t('preparing-scan', '正在准备扫描……')

	const label = t('scan-progress-label', '已扫描 {scanned} / {total} 条详情 · {effects} 项效果', {
		scanned: progress.scanned.toLocaleString('zh-CN'),
		total: progress.total.toLocaleString('zh-CN'),
		effects: progress.effects.toLocaleString('zh-CN'),
	})
	return scanEstimatedTimeRemaining.value ? `${label} · ${scanEstimatedTimeRemaining.value}` : label
})
const {
	data: issueTypeSchema,
	isPending: isLoadingIssueTypes,
	isError: hasIssueTypeSchemaError,
	isFetching: isFetchingIssueTypes,
	refetch: refetchIssueTypes,
} = useQuery({
	queryKey: ['delphi', 'issue-types', 'schema'] as const,
	queryFn: () => client.labrinth.tech_review_internal.getIssueTypeSchema(),
	staleTime: 60_000,
})
const issueTypeOptions = computed(() =>
	[...new Set([...Object.keys(issueTypeSchema.value ?? {}), ...form.onIssueTypes])]
		.sort((first, second) => first.localeCompare(second))
		.map((issueType) => ({
			value: issueType,
			label: issueType,
		})),
)
const ruleInputSchemaText = computed(() =>
	ruleSchema.value ? formatRuleSchema(ruleSchema.value.input, ruleSchema.value.components) : '',
)
const ruleOutputSchemaText = computed(() =>
	ruleSchema.value ? formatRuleSchema(ruleSchema.value.output, ruleSchema.value.components) : '',
)
const parsedRawTestTraceInput = computed(() => {
	if (!rawTestTraceInput.value.trim()) {
		return {
			input: null,
			error: null,
		}
	}

	let parsed: unknown
	try {
		parsed = JSON.parse(rawTestTraceInput.value)
	} catch {
		return {
			input: null,
			error: t('invalid-cel-json', '请输入有效的 CEL JSON。'),
		}
	}

	if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
		return {
			input: null,
			error: t('cel-json-object-required', 'CEL JSON 必须是一个对象。'),
		}
	}

	const trace = (parsed as Record<string, unknown>).trace
	if (typeof trace !== 'object' || trace === null || Array.isArray(trace)) {
		return {
			input: null,
			error: t('cel-json-trace-required', 'CEL JSON 必须包含 trace 对象。'),
		}
	}

	const { issue_type: issueType, severity } = trace as Record<string, unknown>
	if (typeof issueType !== 'string') {
		return {
			input: null,
			error: t('cel-json-issue-type-invalid', 'CEL JSON 中的 trace.issue_type 必须是字符串。'),
		}
	}
	if (!TRACE_SEVERITIES.includes(severity as Labrinth.TechReview.Internal.DelphiSeverity)) {
		return {
			input: null,
			error: t('cel-json-severity-invalid', 'CEL JSON 中的 trace.severity 无效。'),
		}
	}

	return {
		input: parsed as Labrinth.TechReview.Internal.RuleInput,
		error: null,
	}
})
const rawTestTraceError = computed(() => parsedRawTestTraceInput.value.error)
const isTestTraceInputMissing = computed(
	() => testTraceMode.value === 'json' && !rawTestTraceInput.value.trim(),
)
const testTraceInputError = computed(() =>
	testTraceMode.value === 'fields' ? traceDataError.value : rawTestTraceError.value,
)
const activeTestTraceIssueType = computed(() =>
	testTraceMode.value === 'fields'
		? testTraceForm.issueType
		: parsedRawTestTraceInput.value.input?.trace.issue_type,
)
const activeTestTraceSeverity = computed(() =>
	testTraceMode.value === 'fields'
		? testTraceForm.severity
		: parsedRawTestTraceInput.value.input?.trace.severity,
)
const isTestTraceIssueTypeExcluded = computed(
	() =>
		activeTestTraceIssueType.value !== undefined &&
		form.onIssueTypes.length > 0 &&
		!form.onIssueTypes.includes(activeTestTraceIssueType.value),
)
const testTracePreview = computed(() => {
	const effect = ruleTestEffects.value[0] ?? null
	const originalSeverity = activeTestTraceSeverity.value ?? 'low'
	const effectiveSeverity = effect?.severity ?? originalSeverity
	let summary: string

	if (!effect) {
		summary = t('test-no-change', '此规则不会更改该追踪。')
	} else if (effect.severity !== originalSeverity) {
		summary = t('severity-changed', '严重程度从 {from} 更改为 {to}。', {
			from: severityLabel(originalSeverity),
			to: severityLabel(effect.severity),
		})
	} else {
		summary = t('matched-no-severity-change', '规则匹配成功，严重程度未更改。')
	}

	return {
		effect,
		effectiveSeverity,
		summary,
	}
})

function isRuleLive(rule: Labrinth.TechReview.Internal.DelphiRule): boolean {
	return rule.current_revision === undefined || rule.revision === rule.current_revision
}

const severityLabels: Record<Labrinth.TechReview.Internal.DelphiSeverity, string> = {
	low: t('severity-low', '低'),
	medium: t('severity-medium', '中'),
	high: t('severity-high', '高'),
	severe: t('severity-severe', '严重'),
	malware: t('severity-malware', '恶意软件'),
	hidden: t('severity-hidden', '已隐藏'),
}

function severityLabel(severity: Labrinth.TechReview.Internal.DelphiSeverity): string {
	return severityLabels[severity]
}

function scanPhaseLabel(phase: string): string {
	switch (phase) {
		case 'scanning':
			return t('scan-phase-scanning', '扫描中')
		case 'complete':
			return t('scan-phase-complete', '已完成')
		default:
			return phase
	}
}

function getSeverityBadgeColor(severity: Labrinth.TechReview.Internal.DelphiSeverity): string {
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

function isSchema(value: unknown): value is Labrinth.TechReview.Internal.DelphiRuleSchema {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function resolveRuleSchema(
	schema: Labrinth.TechReview.Internal.DelphiRuleSchema,
	components: Record<string, Labrinth.TechReview.Internal.DelphiRuleSchema>,
): Labrinth.TechReview.Internal.DelphiRuleSchema {
	let resolved = schema
	const visited = new Set<string>()

	while (typeof resolved.$ref === 'string') {
		const name = decodeURIComponent(resolved.$ref.split('/').at(-1) ?? '')
		if (!name || visited.has(name) || !components[name]) break

		visited.add(name)
		resolved = components[name]
	}

	return resolved
}

function getRuleSchemaLabel(
	schema: Labrinth.TechReview.Internal.DelphiRuleSchema,
	components: Record<string, Labrinth.TechReview.Internal.DelphiRuleSchema>,
): string {
	if (typeof schema.$ref === 'string') {
		return decodeURIComponent(schema.$ref.split('/').at(-1) ?? '') || 'context'
	}

	const resolved = resolveRuleSchema(schema, components)
	const types = Array.isArray(resolved.type)
		? resolved.type.filter((type): type is string => typeof type === 'string')
		: typeof resolved.type === 'string'
			? [resolved.type]
			: []
	return types.join(' | ') || 'context'
}

function getCelSchemaCompletions(receiver?: string): Ace.Completion[] {
	const response = ruleSchema.value
	if (!response) return []

	let schema = response.input
	for (const segment of receiver?.split('.') ?? []) {
		const resolved = resolveRuleSchema(schema, response.components)
		if (!isSchema(resolved.properties)) return []

		const property = resolved.properties[segment]
		if (!isSchema(property)) return []
		schema = property
	}

	const resolved = resolveRuleSchema(schema, response.components)
	if (!isSchema(resolved.properties)) return []

	return Object.entries(resolved.properties)
		.filter((entry): entry is [string, Labrinth.TechReview.Internal.DelphiRuleSchema] =>
			isSchema(entry[1]),
		)
		.map(([value, property]) => ({
			value,
			score: 1_000,
			meta: getRuleSchemaLabel(property, response.components),
		}))
}

function formatRuleSchema(
	schema: Labrinth.TechReview.Internal.DelphiRuleSchema,
	components: Record<string, Labrinth.TechReview.Internal.DelphiRuleSchema>,
	depth = 0,
	visitedReferences = new Set<string>(),
): string {
	if (typeof schema.$ref === 'string') {
		const name = decodeURIComponent(schema.$ref.split('/').at(-1) ?? '')
		if (visitedReferences.has(name)) return name || 'unknown'

		const referencedSchema = components[name]
		if (!referencedSchema) return name || 'unknown'

		const visited = new Set(visitedReferences)
		visited.add(name)
		return formatRuleSchema(referencedSchema, components, depth, visited)
	}

	const resolved = schema
	const alternatives = [resolved.oneOf, resolved.anyOf].find(Array.isArray)
	if (alternatives) {
		return alternatives
			.filter(isSchema)
			.map((alternative) => formatRuleSchema(alternative, components, depth, visitedReferences))
			.join(' | ')
	}

	if (Array.isArray(resolved.enum)) {
		return resolved.enum.map((value) => JSON.stringify(value)).join(' | ')
	}

	const declaredTypes = Array.isArray(resolved.type)
		? resolved.type.filter((type): type is string => typeof type === 'string')
		: typeof resolved.type === 'string'
			? [resolved.type]
			: []
	const nullable = resolved.nullable === true || declaredTypes.includes('null')
	const type = declaredTypes.find((value) => value !== 'null')
	let formatted: string

	if (type === 'object' || isSchema(resolved.properties) || resolved.additionalProperties) {
		const properties = isSchema(resolved.properties) ? resolved.properties : {}
		const required = new Set(
			Array.isArray(resolved.required)
				? resolved.required.filter((name): name is string => typeof name === 'string')
				: [],
		)
		const indentation = '  '.repeat(depth)
		const childIndentation = '  '.repeat(depth + 1)
		const lines = Object.entries(properties)
			.filter((entry): entry is [string, Labrinth.TechReview.Internal.DelphiRuleSchema] =>
				isSchema(entry[1]),
			)
			.map(
				([name, property]) =>
					`${childIndentation}${JSON.stringify(name)}${required.has(name) ? '' : '?'}: ${formatRuleSchema(property, components, depth + 1, visitedReferences)}`,
			)

		if (isSchema(resolved.additionalProperties)) {
			lines.push(
				`${childIndentation}[key: string]: ${formatRuleSchema(resolved.additionalProperties, components, depth + 1, visitedReferences)}`,
			)
		} else if (resolved.additionalProperties === true) {
			lines.push(`${childIndentation}[key: string]: unknown`)
		}

		formatted = lines.length === 0 ? '{}' : `{\n${lines.join(',\n')}\n${indentation}}`
	} else if (type === 'array') {
		formatted = isSchema(resolved.items)
			? `Array<${formatRuleSchema(resolved.items, components, depth, visitedReferences)}>`
			: 'unknown[]'
	} else if (type === 'integer' || type === 'number') {
		formatted = 'number'
	} else if (type === 'boolean' || type === 'string' || type === 'null') {
		formatted = type
	} else {
		formatted = 'unknown'
	}

	return nullable && formatted !== 'null' ? `${formatted} | null` : formatted
}

function onRuleEditorInit(editor: Ace.Editor) {
	ruleEditorInstance.value = editor
	editor.session.setUseWrapMode(true)
}

function handleRuleInput(rule: string) {
	form.rule = rule
	queueRuleTest()
}

function getTestRuleInput(): Labrinth.TechReview.Internal.RuleInput | null {
	if (testTraceMode.value === 'json') {
		return parsedRawTestTraceInput.value.input
	}

	let data: unknown
	try {
		data = JSON.parse(testTraceForm.data)
	} catch {
		traceDataError.value = t('invalid-trace-data-json', '请输入有效的追踪 JSON 数据。')
		return null
	}

	if (typeof data !== 'object' || data === null || Array.isArray(data)) {
		traceDataError.value = t('trace-data-json-object-required', '追踪数据必须是 JSON 对象。')
		return null
	}

	traceDataError.value = null
	const trace: Labrinth.TechReview.Internal.RuleTrace = {
		key: testTraceForm.key,
		issue_type: testTraceForm.issueType,
		severity: testTraceForm.severity,
		jar: testTraceForm.jar.trim() || null,
		file_path: testTraceForm.filePath,
		data: data as Record<string, unknown>,
	}

	return {
		...TEST_INPUT_METADATA,
		trace,
		file_traces: [trace],
	}
}

async function testRule() {
	if (!isRuleModalOpen.value) return

	const requestId = ++ruleTestRequestId
	const rule = form.rule.trim()
	ruleTestEffects.value = []
	ruleTestError.value = null
	traceDataError.value = null

	if (!rule) {
		isTestingRule.value = false
		ruleTestError.value = {
			summary: t('cel-expression-required', '请输入 CEL 表达式进行测试。'),
			details: [],
		}
		return
	}

	const input = getTestRuleInput()
	if (!input) {
		isTestingRule.value = false
		return
	}

	isTestingRule.value = true
	try {
		const response = await client.labrinth.tech_review_internal.testRule({
			rule,
			inputs: [input],
		})
		if (requestId !== ruleTestRequestId) return

		ruleTestEffects.value = response.effects
	} catch (error) {
		if (requestId !== ruleTestRequestId) return

		const details =
			error instanceof ModrinthServerError && Array.isArray(error.v1Error?.details)
				? error.v1Error.details.filter((detail): detail is string => typeof detail === 'string')
				: []
		ruleTestError.value = {
			summary: error instanceof Error ? error.message : t('rule-test-error', '无法测试该规则。'),
			details,
		}
	} finally {
		if (requestId === ruleTestRequestId) {
			isTestingRule.value = false
		}
	}
}

const testRuleDebounced = useDebounceFn(testRule, 350)

function queueRuleTest() {
	if (!isRuleModalOpen.value) return

	ruleTestRequestId += 1
	ruleTestEffects.value = []
	ruleTestError.value = null
	isTestingRule.value = true
	void testRuleDebounced()
}

watch(
	testTraceForm,
	() => {
		if (testTraceMode.value === 'fields') queueRuleTest()
	},
	{ flush: 'sync' },
)
watch(
	rawTestTraceInput,
	() => {
		if (testTraceMode.value === 'json') queueRuleTest()
	},
	{ flush: 'sync' },
)
watch(testTraceMode, queueRuleTest, { flush: 'sync' })

async function loadRules() {
	isLoading.value = true
	loadFailed.value = false
	try {
		rules.value = await client.labrinth.tech_review_internal.getRules()
		affectedDetailsPages.clear()
		processingOnlyAffectedRuleIds.clear()
	} catch (error) {
		console.error('Failed to load Delphi rules', error)
		loadFailed.value = true
	} finally {
		isLoading.value = false
	}
}

async function loadRuleSchema() {
	if (ruleSchema.value || isLoadingRuleSchema.value) return

	isLoadingRuleSchema.value = true
	ruleSchemaError.value = null
	try {
		ruleSchema.value = await client.labrinth.tech_review_internal.getRuleSchema()
	} catch (error) {
		console.error('Failed to load Delphi rule schema', error)
		ruleSchemaError.value = t('rule-schema-load-error', '无法加载规则的输入与输出架构。')
	} finally {
		isLoadingRuleSchema.value = false
	}
}

function getVisibleRuleDetails(
	rule: Labrinth.TechReview.Internal.DelphiRule,
): Labrinth.TechReview.Internal.DelphiRuleAffectedDetail[] {
	return affectedDetailsPages.get(rule.id)?.details ?? rule.affected_details
}

function getAffectedDetailsPage(rule: Labrinth.TechReview.Internal.DelphiRule): number {
	return affectedDetailsPages.get(rule.id)?.page ?? 1
}

function getAffectedDetailsTotal(rule: Labrinth.TechReview.Internal.DelphiRule): number {
	return affectedDetailsPages.get(rule.id)?.total ?? rule.affected_details_count
}

function getAffectedDetailsPageCount(rule: Labrinth.TechReview.Internal.DelphiRule): number {
	return Math.max(Math.ceil(getAffectedDetailsTotal(rule) / AFFECTED_DETAILS_PAGE_SIZE), 1)
}

function getAffectedDetailsPageStart(rule: Labrinth.TechReview.Internal.DelphiRule): number {
	const total = getAffectedDetailsTotal(rule)
	if (total === 0) return 0
	return (getAffectedDetailsPage(rule) - 1) * AFFECTED_DETAILS_PAGE_SIZE + 1
}

function getAffectedDetailsPageEnd(rule: Labrinth.TechReview.Internal.DelphiRule): number {
	return Math.min(
		getAffectedDetailsPage(rule) * AFFECTED_DETAILS_PAGE_SIZE,
		getAffectedDetailsTotal(rule),
	)
}

function getAffectedDetailLink(
	detail: Labrinth.TechReview.Internal.DelphiRuleAffectedDetail,
): string {
	return `/moderation/project-review?project=${encodeURIComponent(detail.project_id)}&highlightTrace=${encodeURIComponent(detail.detail_id)}`
}

function getProjectLink(detail: Labrinth.TechReview.Internal.DelphiRuleAffectedDetail): string {
	return `/project/${detail.project_id}`
}

function getVersionLink(detail: Labrinth.TechReview.Internal.DelphiRuleAffectedDetail): string {
	return `/project/${detail.project_id}/version/${detail.version_id}`
}

function isShowingProcessingAffectedDetailsOnly(
	rule: Labrinth.TechReview.Internal.DelphiRule,
): boolean {
	return processingOnlyAffectedRuleIds.has(rule.id)
}

async function setProcessingAffectedDetailsOnly(
	rule: Labrinth.TechReview.Internal.DelphiRule,
	processingOnly: boolean,
) {
	if (loadingAffectedRuleIds.has(rule.id)) return

	if (processingOnly) {
		processingOnlyAffectedRuleIds.add(rule.id)
		const loaded = await loadAffectedDetailsPage(rule, 1)
		if (!loaded) processingOnlyAffectedRuleIds.delete(rule.id)
	} else {
		processingOnlyAffectedRuleIds.delete(rule.id)
		affectedDetailsPages.delete(rule.id)
	}
}

async function switchAffectedDetailsPage(
	rule: Labrinth.TechReview.Internal.DelphiRule,
	page: number,
) {
	if (loadingAffectedRuleIds.has(rule.id)) return
	if (page === 1 && !isShowingProcessingAffectedDetailsOnly(rule)) {
		affectedDetailsPages.delete(rule.id)
		return
	}

	await loadAffectedDetailsPage(rule, page)
}

async function loadAffectedDetailsPage(
	rule: Labrinth.TechReview.Internal.DelphiRule,
	page: number,
): Promise<boolean> {
	loadingAffectedRuleIds.add(rule.id)
	try {
		const response = await client.labrinth.tech_review_internal.getRuleAffectedDetails(rule.id, {
			limit: AFFECTED_DETAILS_PAGE_SIZE,
			page: page - 1,
			processing_only: isShowingProcessingAffectedDetailsOnly(rule),
		})
		affectedDetailsPages.set(rule.id, {
			page,
			total: response.total,
			details: response.details,
		})
		return true
	} catch (error) {
		console.error('Failed to load details affected by Delphi rule', error)
		addNotification({
			type: 'error',
			title: t('affected-details-load-error', '加载受影响详情失败'),
			text: t('affected-details-page-error', '无法加载请求的受影响详情页面。'),
		})
		return false
	} finally {
		loadingAffectedRuleIds.delete(rule.id)
	}
}

function openCreateModal() {
	if (isScanning.value) return
	editingRuleId.value = null
	form.name = ''
	form.priority = 0
	form.rule = DEFAULT_RULE
	form.onIssueTypes = []
	Object.assign(testTraceForm, createTestTraceForm())
	testTraceMode.value = 'fields'
	rawTestTraceInput.value = ''
	isRuleModalOpen.value = true
	ruleModal.value?.show()
	nextTick(() => ruleEditorInstance.value?.resize(true))
	void loadRuleSchema()
	void testRule()
}

function openEditModal(rule: Labrinth.TechReview.Internal.DelphiRule) {
	if (isScanning.value) return
	editingRuleId.value = rule.id
	form.name = rule.name
	form.priority = rule.priority
	form.rule = rule.rule
	form.onIssueTypes = [...rule.on_issue_types]
	Object.assign(testTraceForm, createTestTraceForm())
	testTraceMode.value = 'fields'
	rawTestTraceInput.value = ''
	isRuleModalOpen.value = true
	ruleModal.value?.show()
	nextTick(() => ruleEditorInstance.value?.resize(true))
	void loadRuleSchema()
	void testRule()
}

function closeRuleModal() {
	ruleModal.value?.hide()
}

function handleRuleModalHide() {
	isRuleModalOpen.value = false
	ruleEditorInstance.value = null
	ruleTestRequestId += 1
	isTestingRule.value = false
}

async function saveRule() {
	if (isSaving.value || isScanning.value) return

	const priority = form.priority
	if (
		!form.name.trim() ||
		!form.rule.trim() ||
		typeof priority !== 'number' ||
		!Number.isInteger(priority) ||
		priority < -2147483648 ||
		priority > 2147483647
	) {
		addNotification({
			type: 'error',
			title: t('invalid-rule', '规则无效'),
			text: t('rule-required-fields', '请填写名称、整数优先级和 CEL 表达式。'),
		})
		return
	}

	isSaving.value = true
	const payload = {
		name: form.name,
		priority,
		rule: form.rule,
		on_issue_types: form.onIssueTypes,
	}

	try {
		if (editingRuleId.value === null) {
			await client.labrinth.tech_review_internal.createRule(payload)
		} else {
			await client.labrinth.tech_review_internal.updateRule(editingRuleId.value, payload)
		}
		closeRuleModal()
		addNotification({
			type: 'success',
			title: t('rule-saved', '规则已保存'),
			text: t('rule-effective-after-scan', '规则将在下一次手动扫描后生效。'),
		})
		await loadRules()
	} catch (error) {
		console.error('Failed to save Delphi rule', error)
		addNotification({
			type: 'error',
			title: t('rule-save-error', '保存规则失败'),
			text: t('check-cel-and-retry', '请检查 CEL 表达式后重试。'),
		})
	} finally {
		isSaving.value = false
	}
}

function openDeleteModal(rule: Labrinth.TechReview.Internal.DelphiRule) {
	if (isScanning.value) return
	ruleToDelete.value = rule
	deleteModal.value?.show()
}

async function deleteRule() {
	if (isScanning.value) return
	const rule = ruleToDelete.value
	if (!rule) return

	try {
		await client.labrinth.tech_review_internal.deleteRule(rule.id)
		addNotification({
			type: 'success',
			title: t('rule-deleted', '规则已删除'),
			text: t('rule-removed-after-scan', '规则“{name}”将在下一次手动扫描后移除。', {
				name: rule.name,
			}),
		})
		await loadRules()
	} catch (error) {
		console.error('Failed to delete Delphi rule', error)
		addNotification({
			type: 'error',
			title: t('rule-delete-error', '删除规则失败'),
			text: t('delphi-rule-delete-error', '无法删除 Delphi 规则。'),
		})
	} finally {
		ruleToDelete.value = null
	}
}

function updateScanProgress(progress: Labrinth.TechReview.Internal.DelphiRuleScanEvent) {
	scanProgress.value = progress

	if (progress.phase !== 'scanning' || progress.total === 0 || progress.scanned >= progress.total) {
		scanEstimatedSecondsRemaining.value = null
		return
	}

	const previousSample = scanProgressSamples.at(-1)
	if (!previousSample || progress.scanned > previousSample.scanned) {
		scanProgressSamples.push({ scanned: progress.scanned, recordedAt: Date.now() })
		if (scanProgressSamples.length > SCAN_RATE_SAMPLE_COUNT) scanProgressSamples.shift()
	}

	const firstSample = scanProgressSamples[0]
	const latestSample = scanProgressSamples.at(-1)
	if (!firstSample || !latestSample || firstSample === latestSample) {
		scanEstimatedSecondsRemaining.value = null
		return
	}

	const elapsedSeconds = (latestSample.recordedAt - firstSample.recordedAt) / 1000
	const scannedDetails = latestSample.scanned - firstSample.scanned
	if (elapsedSeconds <= 0 || scannedDetails <= 0) {
		scanEstimatedSecondsRemaining.value = null
		return
	}

	const detailsPerSecond = scannedDetails / elapsedSeconds
	scanEstimatedSecondsRemaining.value = (progress.total - progress.scanned) / detailsPerSecond
}

async function runFullScan() {
	if (isScanning.value) return

	isScanning.value = true
	scanProgress.value = null
	scanEstimatedSecondsRemaining.value = null
	scanProgressSamples.length = 0
	scanAbortController = new AbortController()
	let completed = false

	try {
		const stream = await client.labrinth.tech_review_internal.scanRules(scanAbortController.signal)
		const reader = stream.getReader()
		const decoder = new TextDecoder()
		const parser = new SseParser()

		const processItems = (items: ReturnType<SseParser['feed']>) => {
			let latestProgress: Labrinth.TechReview.Internal.DelphiRuleScanEvent | null = null
			for (const item of items) {
				if (item.kind !== 'event') continue

				if (item.event === 'failed') {
					const error = JSON.parse(
						item.data,
					) as Labrinth.TechReview.Internal.DelphiRuleScanErrorEvent
					throw new Error(error.message)
				}

				if (item.event === 'progress' || item.event === 'complete') {
					latestProgress = JSON.parse(item.data) as Labrinth.TechReview.Internal.DelphiRuleScanEvent
					completed ||= item.event === 'complete'
				}
			}

			if (!latestProgress) return false
			updateScanProgress(latestProgress)
			return true
		}

		while (true) {
			const { done, value } = await reader.read()
			if (done) break
			const progressUpdated = processItems(parser.feed(decoder.decode(value, { stream: true })))
			if (progressUpdated) {
				await new Promise<void>((resolve) => setTimeout(resolve, 0))
			}
		}

		const finalChunk = decoder.decode()
		if (finalChunk) processItems(parser.feed(finalChunk))
		processItems(parser.end())

		const completedProgress =
			scanProgress.value as Labrinth.TechReview.Internal.DelphiRuleScanEvent | null
		if (!completed || !completedProgress) {
			throw new Error(t('scan-ended-before-publish', '扫描流在发布新修订版之前意外结束。'))
		}

		addNotification({
			type: 'success',
			title: t('rule-scan-complete', '规则扫描已完成'),
			text: t('rule-scan-summary', '修订版 {revision} 已扫描 {count} 条详情。', {
				revision: completedProgress.revision,
				count: completedProgress.scanned.toLocaleString('zh-CN'),
			}),
		})
		await loadRules()
	} catch (error) {
		console.error('Failed to scan Delphi rules', error)
		addNotification({
			type: 'error',
			title: t('rule-scan-failed', '规则扫描失败'),
			text:
				error instanceof Error
					? error.message
					: t('previous-rule-revision-active', '上一规则修订版仍保持生效。'),
		})
	} finally {
		isScanning.value = false
		scanAbortController = null
	}
}

onMounted(loadRules)
onUnmounted(() => scanAbortController?.abort())
</script>

<style scoped>
.rule-test-error {
	display: block;
	font-family: monospace;
	font-size: 0.75rem;
	line-height: 1.625;
	overflow-wrap: anywhere;
	white-space: pre-wrap;
}

.rule-test-error > span {
	display: block;
}

.rule-test-error-detail {
	margin-inline-start: 1rem;
}
</style>

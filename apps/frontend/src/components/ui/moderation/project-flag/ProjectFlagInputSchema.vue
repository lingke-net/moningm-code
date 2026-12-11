<template>
	<div>
		<div class="flex flex-wrap items-center gap-4">
			<slot name="reference" />
			<button
				type="button"
				class="flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-sm font-semibold text-contrast"
				:aria-expanded="isOpen"
				:aria-controls="schemaId"
				@click="isOpen = !isOpen"
			>
				<ChevronRightIcon class="size-4 transition-transform" :class="{ 'rotate-90': isOpen }" />
				{{ t('input-schema', '输入结构') }}
			</button>
		</div>
		<div
			v-if="isOpen"
			:id="schemaId"
			class="mt-3 rounded-xl border border-solid border-surface-5 bg-surface-2 p-3"
		>
			<div v-if="isPending" role="status" class="flex items-center gap-2 text-secondary">
				<LoaderCircleIcon class="size-4 animate-spin" />
				{{ t('loading-schema', '正在加载结构……') }}
			</div>
			<div v-else-if="isError" role="alert" class="flex flex-col items-start gap-2">
				<p class="m-0 text-sm text-red">
					{{ t('load-input-schema-error', '无法加载输入结构：{error}', { error: error?.message }) }}
				</p>
				<Button :disabled="isFetching" @click="refetch()">{{ t('retry', '重试') }}</Button>
			</div>
			<div v-else class="max-h-96 overflow-auto whitespace-pre-wrap break-words font-mono text-sm">
				{{ example }}
			</div>
		</div>
		<section
			class="mt-3 flex flex-col gap-3"
			:aria-label="t('project-context-inspector', '项目上下文查看器')"
		>
			<div class="flex flex-wrap items-center gap-3">
				<label :for="projectIdInputId" class="text-sm font-semibold text-contrast">{{
					t('project-id', '项目 ID')
				}}</label>
				<Input
					:id="projectIdInputId"
					v-model="projectIdInput"
					:placeholder="t('base62-project-id', 'Base62 项目 ID')"
					autocomplete="off"
					:spellcheck="false"
					:aria-describedby="contextHelpId"
					@keydown.enter.prevent="loadContext"
				/>
				<Button :disabled="!isProjectIdValid || isContextFetching" @click="loadContext">
					{{ t('load-context', '加载上下文') }}
				</Button>
			</div>
			<p :id="contextHelpId" class="m-0 text-sm text-secondary">
				{{
					t(
						'project-context-help',
						'请输入 Base62 项目 ID，而不是 slug。此操作会加载项目当前上下文，但不会运行规则或推理。不会扫描文件，因此 scanned_files 为空。project link_urls 会将平台键映射到包含 platform、donation 和 url 的对象。决策问题可分别选择标题、简介、描述、链接、slug、许可证（ID、名称、URL）、分类、其他分类、画廊标题、画廊描述、版本名称、版本号、版本更新日志、版本文件名以及带类型的 Java/基岩版服务器列表地址。版本文本包括所有可用项目版本。只会发送所选字段；账户/隐私数据、审核数据、服务器 ping 响应和任意原始组件均不会发送。在评估规则时，可通过 ai.decisions 访问命名答案。',
					)
				}}
			</p>
			<div
				v-if="submittedProjectId"
				class="rounded-xl border border-solid border-surface-5 bg-surface-2 p-3"
				:aria-busy="isContextFetching"
			>
				<p class="mb-3 mt-0 text-sm font-semibold text-contrast">
					{{
						t('context-for-project', '项目 {projectId} 的上下文', { projectId: submittedProjectId })
					}}
				</p>
				<div v-if="isContextFetching" role="status" class="flex items-center gap-2 text-secondary">
					<LoaderCircleIcon class="size-4 animate-spin" aria-hidden="true" />
					{{ t('loading-project-context', '正在加载项目上下文……') }}
				</div>
				<div v-else-if="isContextError" role="alert" class="flex flex-col items-start gap-2">
					<p class="m-0 text-sm text-red">
						{{
							t('load-project-context-error', '无法加载项目上下文：{error}', {
								error: contextError?.message,
							})
						}}
					</p>
					<Button :disabled="isContextFetching" @click="refetchContext()">{{
						t('retry-load-context', '重试加载上下文')
					}}</Button>
				</div>
				<pre
					v-else-if="context"
					:aria-label="t('project-context-json', '项目上下文 JSON')"
					tabindex="0"
					class="m-0 max-h-96 overflow-auto whitespace-pre-wrap break-words font-mono text-sm"
					>{{ formattedContext }}</pre
				>
			</div>
		</section>
		<details class="group mt-3">
			<summary
				class="flex w-fit cursor-pointer list-none items-center gap-1 text-sm font-semibold text-contrast [&::-webkit-details-marker]:hidden"
			>
				<ChevronRightIcon class="size-4 transition-transform group-open:rotate-90" />
				{{ t('imported-packages', '已导入的程序包') }}
			</summary>
			<ul
				class="mb-0 mt-3 flex list-none flex-col gap-2 rounded-xl border border-solid border-surface-5 bg-surface-2 p-3 text-sm"
			>
				<li v-for="pkg in packages" :key="pkg.name">
					<a :href="pkg.docs" target="_blank" rel="noopener noreferrer" class="text-link">{{
						pkg.name
					}}</a>
					<span class="text-secondary"> — {{ pkg.description }}</span>
				</li>
			</ul>
		</details>
	</div>
</template>

<script setup lang="ts">
import { ChevronRightIcon, LoaderCircleIcon } from '@modrinth/assets'
import { Button, injectModrinthClient, Input } from '@modrinth/ui'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref, useId } from 'vue'

import { useModerationChinese } from '~/composables/moderation-chinese'

const t = useModerationChinese()
const packages = [
	{
		name: 'StandardPackage',
		description: '字符串、数组、映射、数学等内置函数。',
		docs: 'https://rhai.rs/book/language/builtin.html',
	},
	{
		name: 'rhai-chrono',
		description: '日期时间解析、格式化、时区和时间间隔处理。',
		docs: 'https://docs.rs/crate/rhai-chrono/0.1.1',
	},
	{
		name: 'rhai-url',
		description: 'URL 解析、属性和查询参数处理。',
		docs: 'https://docs.rs/rhai-url/0.0.6/rhai_url/',
	},
	{
		name: 'rhai-regex',
		description:
			'提供 regex::is_match、regex::find、regex::find_all 和 regex::replace_all 正则表达式函数。',
		docs: 'https://docs.rs/regex/latest/regex/#syntax',
	},
]

const client = injectModrinthClient()
const isOpen = ref(false)
const schemaId = useId()
const { data, isPending, isError, error, isFetching, refetch } = useQuery({
	queryKey: ['moderation', 'project-flag', 'input-example'],
	queryFn: () => client.labrinth.project_flags_internal.getRuleSchema(),
	enabled: isOpen,
	staleTime: 60_000,
})
const example = computed(() => (data.value ? JSON.stringify(data.value, null, 2) : ''))

const projectIdInputId = useId()
const contextHelpId = useId()
const projectIdInput = ref('')
const submittedProjectId = ref('')
const isProjectIdValid = computed(() => /^[0-9A-Za-z]+$/.test(projectIdInput.value.trim()))
const {
	data: context,
	isFetching: isContextFetching,
	isError: isContextError,
	error: contextError,
	refetch: refetchContext,
} = useQuery({
	queryKey: computed(
		() => ['moderation', 'project-flag', 'context', submittedProjectId.value] as const,
	),
	queryFn: () => client.labrinth.project_flags_internal.getProjectContext(submittedProjectId.value),
	enabled: computed(() => !!submittedProjectId.value),
	staleTime: 60_000,
})
const formattedContext = computed(() =>
	context.value ? JSON.stringify(context.value, null, 2) : '',
)

function loadContext() {
	if (!isProjectIdValid.value || isContextFetching.value) return

	const projectId = projectIdInput.value.trim()
	if (submittedProjectId.value === projectId) {
		void refetchContext()
	} else {
		submittedProjectId.value = projectId
	}
}
</script>

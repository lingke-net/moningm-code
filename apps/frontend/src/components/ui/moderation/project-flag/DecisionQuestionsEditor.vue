<template>
	<section class="flex flex-col gap-3" :aria-label="t('decision-questions', '决策问题')">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h3 class="m-0 text-base font-semibold text-contrast">
				{{ t('decision-questions', '决策问题') }}
			</h3>
			<Button :disabled="disabled" @click="addQuestion">
				<PlusIcon />
				{{ t('add-question', '添加问题') }}
			</Button>
		</div>
		<p class="m-0 text-sm text-secondary">
			{{
				t(
					'decision-question-help',
					'每个问题仅使用所选的项目上下文。每个未缓存的问题都会单独调用 AI，包括在测试器中。答案可通过键名在 ai.decisions 中访问。',
				)
			}}
		</p>
		<Table :columns="columns" :data="rows" row-key="index" :row-below-visible="hasError">
			<template #cell-key="{ row }">
				<Input
					:id="`decision-questions-key-${row.index}`"
					v-model="row.entry.key"
					:disabled="disabled"
					:aria-label="t('decision-question-key', '决策问题键')"
					placeholder="endorses_cheating"
					autocomplete="off"
					:spellcheck="false"
					@keydown.enter.prevent
				/>
			</template>
			<template #cell-question="{ row }">
				<Input
					:id="`decision-questions-question-${row.index}`"
					v-model="row.entry.question"
					:disabled="disabled"
					:aria-label="t('decision-question', '决策问题')"
					:placeholder="t('cheating-example', '此文本是否以任何方式宣扬作弊？')"
					autocomplete="off"
					@keydown.enter.prevent
				/>
				<fieldset class="m-0 mt-2 flex flex-col gap-2 border-0 p-0" :disabled="disabled">
					<legend class="mb-2 text-sm font-semibold">
						{{ t('include-context', '包含上下文') }}
					</legend>
					<Checkbox
						v-for="field in contextFields"
						:key="field.value"
						:label="field.label"
						:disabled="disabled"
						:model-value="row.entry.include_context.includes(field.value)"
						@update:model-value="setContext(row.entry, field.value, $event)"
					/>
				</fieldset>
			</template>
			<template #header-actions>
				<span class="sr-only">{{ t('remove', '移除') }}</span>
			</template>
			<template #cell-actions="{ row }">
				<IconButton
					:disabled="disabled"
					:circular="false"
					:label="t('remove-question', '移除第 {index} 个问题', { index: row.index + 1 })"
					@click="entries.splice(row.index, 1)"
				>
					<TrashIcon />
				</IconButton>
			</template>
			<template #row-below="{ row }">
				<p role="alert" class="m-0 px-4 pb-2 text-sm text-red">{{ errors[row.index] }}</p>
			</template>
			<template #empty-state><span /></template>
		</Table>
	</section>
</template>

<script setup lang="ts">
import type { ProjectFlagContextField, ProjectFlagDecisionQuestion } from '@modrinth/api-client'
import { PlusIcon, TrashIcon } from '@modrinth/assets'
import { Button, Checkbox, IconButton, Input, Table, type TableColumn } from '@modrinth/ui'
import { computed } from 'vue'

import { useModerationChinese } from '~/composables/moderation-chinese'

const t = useModerationChinese()
export interface DecisionQuestionEntry extends ProjectFlagDecisionQuestion {
	key: string
}

const contextFields: { value: ProjectFlagContextField; label: string }[] = [
	{ value: 'title', label: t('project-title', '项目标题') },
	{ value: 'summary', label: t('project-summary', '项目简介') },
	{ value: 'description', label: t('project-description', '项目描述') },
	{ value: 'links', label: t('project-links', '项目链接') },
	{ value: 'slug', label: t('project-slug', '项目标识（slug）') },
	{ value: 'license', label: t('project-license', '许可证（ID、名称、URL）') },
	{ value: 'categories', label: t('project-categories', '项目分类') },
	{ value: 'additional_categories', label: t('additional-categories', '其他分类') },
	{ value: 'gallery_titles', label: t('gallery-titles', '画廊标题') },
	{ value: 'gallery_descriptions', label: t('gallery-descriptions', '画廊描述') },
	{ value: 'version_names', label: t('version-names', '版本名称') },
	{ value: 'version_numbers', label: t('version-numbers', '版本号') },
	{ value: 'version_changelogs', label: t('version-changelogs', '版本更新日志') },
	{ value: 'filenames', label: t('version-filenames', '版本文件名') },
	{ value: 'server_addresses', label: t('server-addresses', '服务器列表地址（Java/基岩版）') },
]

function addQuestion() {
	entries.value.push({
		key: '',
		question: '',
		include_context: ['title', 'summary', 'description'],
	})
}

function setContext(
	entry: DecisionQuestionEntry,
	field: ProjectFlagContextField,
	selected: boolean,
) {
	entry.include_context = selected
		? [...entry.include_context, field]
		: entry.include_context.filter((value) => value !== field)
}

const entries = defineModel<DecisionQuestionEntry[]>({ required: true })
const props = defineProps<{ disabled?: boolean; errors: string[] }>()
const rows = computed(() => entries.value.map((entry, index) => ({ entry, index })))
const columns: TableColumn<'key' | 'question' | 'actions'>[] = [
	{ key: 'key', label: t('key', '键'), width: '35%', cellClass: 'pr-2 py-2' },
	{ key: 'question', label: t('question', '问题'), cellClass: 'pr-2 py-2' },
	{ key: 'actions', width: '3.5rem', align: 'right' },
]

function hasError(row: { index: number }) {
	return Boolean(props.errors[row.index])
}
</script>

<template>
	<div
		ref="interactionScope"
		class="editable-review-section flex h-full min-h-0 flex-col gap-2.5 overflow-y-auto overflow-x-hidden px-2 pb-2"
	>
		<div
			class="sticky top-0 z-10 flex shrink-0 items-start justify-between gap-4 bg-surface-1 pt-2"
		>
			<ReviewPanel
				mode="inline"
				:target="{ kind: 'description' }"
				hide-title
				:disabled="isLoading || !!error"
				:interaction-scope="interactionScope"
				class="!w-auto min-w-0 flex-1 pb-2.5"
			/>
			<div class="mt-0.5 flex shrink-0 justify-end gap-1">
				<template v-if="editing">
					<Button type="quiet" size="xs" :disabled="saving" @click="resetEditing">
						{{ t('project-review.description.cancel', '取消') }}
					</Button>
					<Button
						type="colored"
						color="brand"
						size="xs"
						:loading="saving"
						:disabled="!valid"
						@click="save"
					>
						{{ t('project-review.description.save', '保存') }}
					</Button>
				</template>
				<EditButton
					v-else-if="project && !isLoading && !error"
					:section="t('project-review.description.section', '描述')"
					:disabled="saving"
					@click="startEditing"
				/>
			</div>
		</div>
		<div class="min-h-0 flex-1">
			<p class="mb-2 mt-0 rounded-lg bg-surface-2 p-2 text-sm text-secondary">
				{{
					t(
						'project-review.description.language-requirement',
						'审核提示：请确认项目简介使用简体中文。',
					)
				}}
			</p>
			<p v-if="!selection" class="m-0 text-secondary">
				{{ t('project-review.description.no-project-selected', '未选择项目') }}
			</p>
			<p v-else-if="isLoading" role="status" class="m-0">
				{{ t('project-review.description.loading', '加载中……') }}
			</p>
			<div v-else-if="error" role="alert">
				<p class="m-0">{{ t('project-review.description.load-error', '无法加载项目数据') }}</p>
				<Button @click="refresh">{{ t('project-review.description.retry', '重试') }}</Button>
			</div>
			<div v-else-if="editing" class="flex min-h-full flex-col gap-2">
				<TemplateMarkdownEditor
					ref="editor"
					v-model="draft"
					:disabled="saving"
					:hide-formatting-buttons="
						settings.get(moderationSettings.General.HideMarkdownFormattingButtons)
					"
				/>
				<p v-if="validationMessage" class="m-0 text-sm text-red" role="alert">
					{{ validationMessage }}
				</p>
			</div>
			<ProjectPageDescription
				v-else-if="project?.description?.trim()"
				class="text-sm leading-tight"
				:description="project.description"
			/>
			<p v-else class="m-0 text-secondary">
				{{ t('project-review.description.empty', '暂无简介') }}
			</p>
		</div>
	</div>
</template>

<script setup lang="ts">
import { moderationSettings } from '@modrinth/moderation'
import { Button, ProjectPageDescription } from '@modrinth/ui'
import { useTemplateRef } from 'vue'

import TemplateMarkdownEditor from '~/components/project-review/message-thread/template-markdown-editor.vue'
import { useModerationSettings } from '~/composables/moderation'
import { useModerationChinese } from '~/composables/moderation-chinese'
import { injectProjectReviewPageContext } from '~/providers/project-review'

import EditButton from '../project-info/edit/button.vue'
import { useProjectTextEdit } from '../project-info/edit/use-project-text-edit'
import ReviewPanel from '../review-panel/index.vue'

const t = useModerationChinese()
const settings = useModerationSettings()
const interactionScope = useTemplateRef<HTMLElement>('interactionScope')
const { selection, isLoading, error, refresh } = injectProjectReviewPageContext()
const editor = useTemplateRef<InstanceType<typeof TemplateMarkdownEditor>>('editor')
const {
	project,
	saving,
	editing,
	draft,
	valid,
	validationMessage,
	startEditing,
	resetEditing,
	save,
} = useProjectTextEdit('description', () => editor.value?.focus())
</script>

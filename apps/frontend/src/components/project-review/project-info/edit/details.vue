<template>
	<EditModal
		ref="modal"
		section="详情"
		:saving="saving"
		:can-save="canSave"
		width="32rem"
		@cancel="reset"
		@save="save"
	>
		<div class="flex flex-col gap-6">
			<div class="flex flex-col gap-2">
				<label id="project-review-visibility-label" class="font-semibold text-contrast">
					可见性
				</label>
				<Combobox
					v-model="visibility"
					:options="visibilityOptions"
					:disabled="saving"
					aria-labelledby="project-review-visibility-label"
					trigger-type="base"
				/>
			</div>
			<div v-if="!project?.minecraft_server" class="flex flex-col gap-2">
				<label id="project-review-monetization-label" class="font-semibold text-contrast">
					盈利状态
				</label>
				<Combobox
					v-model="monetization"
					:options="monetizationOptions"
					:disabled="saving"
					aria-labelledby="project-review-monetization-label"
					trigger-type="base"
				/>
			</div>
		</div>
	</EditModal>
</template>

<script setup lang="ts">
import type { Labrinth } from '@modrinth/api-client'
import { Combobox } from '@modrinth/ui'
import { computed, ref, useTemplateRef } from 'vue'

import EditModal from './edit-modal.vue'
import { useProjectInfoEdit } from './use-project-edit'

type Visibility = Labrinth.Projects.v3.ProjectVisibility
type MonetizationStatus = Labrinth.Projects.v2.MonetizationStatus

const { project, saving, beginEditing, saveProject } = useProjectInfoEdit()
const modal = useTemplateRef<InstanceType<typeof EditModal>>('modal')
const visibility = ref<Visibility>('public')
const monetization = ref<MonetizationStatus>('monetized')
const currentVisibility = computed<Visibility>(() => project.value?.visibility ?? 'private')
const visibilityOptions = [
	{
		value: 'public',
		label: '公开',
		subLabel: '可通过 URL、你的个人资料和搜索看到。',
	},
	{
		value: 'unlisted',
		label: '未列出',
		subLabel: '仅可通过 URL 查看，不会显示在个人资料或搜索中。',
	},
	{
		value: 'private',
		label: '私密',
		subLabel: '不公开可见，仅项目成员可访问。',
	},
] satisfies { value: Visibility; label: string; subLabel: string }[]
const monetizationOptions = [
	{ value: 'monetized', label: '已盈利' },
	{ value: 'demonetized', label: '已取消盈利' },
	{ value: 'force-demonetized', label: '强制取消盈利' },
] satisfies { value: MonetizationStatus; label: string }[]
const patch = computed<Labrinth.Projects.v3.EditProjectRequest>(() => {
	const result: Labrinth.Projects.v3.EditProjectRequest = {}
	if (visibility.value !== currentVisibility.value) {
		result.visibility = visibility.value
	}
	if (
		!project.value?.minecraft_server &&
		monetization.value !== project.value?.monetization_status
	) {
		result.monetization_status = monetization.value
	}
	return result
})
const canSave = computed(
	() => !!project.value && !saving.value && Object.keys(patch.value).length > 0,
)

function reset() {
	visibility.value = currentVisibility.value
	monetization.value = project.value?.monetization_status ?? 'monetized'
}

function show() {
	if (!project.value || saving.value) return
	beginEditing()
	reset()
	modal.value?.show()
}

async function save() {
	if (!canSave.value) return
	if (await saveProject(patch.value)) modal.value?.hide()
}

defineExpose({ show })
</script>

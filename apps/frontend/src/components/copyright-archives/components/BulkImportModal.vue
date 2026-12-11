<script setup lang="ts">
import { Button, injectNotificationManager, NewModal } from '@modrinth/ui'
import { computed, ref } from 'vue'

import { useAdminChinese } from '~/composables/admin-chinese'

import type { ArchiveInput } from '../types'
import { parseImport } from '../validation'
import JsonEditor from './JsonEditor.vue'

const props = defineProps<{
	existingIds: string[]
	persist: (entries: ArchiveInput[]) => Promise<boolean>
	saving: boolean
}>()
const { addNotification } = injectNotificationManager()
const t = useAdminChinese()
const submitted = ref(false)
const modal = ref<InstanceType<typeof NewModal>>()
const json = ref('')
const preview = computed(() => {
	if (!json.value.trim()) return { entries: [], error: '' }
	try {
		return { entries: parseImport(json.value, new Set(props.existingIds)), error: '' }
	} catch (error) {
		return { entries: [], error: error instanceof Error ? error.message : String(error) }
	}
})
const replacements = computed(() => preview.value.entries.filter((entry) => entry.id).length)
function show() {
	json.value = ''
	submitted.value = false
	modal.value?.show()
}
async function save() {
	submitted.value = true
	if (props.saving) return
	if (!preview.value.entries.length || preview.value.error) {
		addNotification({
			title: t('copyright-archives.import-error', '导入版权档案失败'),
			text:
				preview.value.error || t('copyright-archives.enter-json-array', '请输入归档 JSON 数组。'),
			type: 'error',
		})
		return
	}
	if (await props.persist(preview.value.entries)) modal.value?.hide()
}
defineExpose({ show })
</script>

<template>
	<NewModal
		ref="modal"
		:header="t('copyright-archives.bulk-import-title', '批量导入版权档案')"
		width="720px"
		max-width="calc(100vw - 2rem)"
		:close-on-click-outside="false"
		:disable-close="saving"
	>
		<div class="flex flex-col gap-4">
			<p class="m-0">
				{{
					t(
						'copyright-archives.bulk-import-description',
						'粘贴归档 JSON 数组。新建档案时省略 ID；填写已有 ID 则会替换该档案的全部信息。',
					)
				}}
			</p>
			<div class="flex flex-col gap-2">
				<span class="font-semibold">{{ t('copyright-archives.archives-json', '档案 JSON') }}</span>
				<JsonEditor
					v-model="json"
					:label="t('copyright-archives.archives-json', '档案 JSON')"
					:disabled="saving"
					:error="submitted && !!preview.error"
				/>
			</div>
			<p v-if="preview.entries.length" role="status" class="m-0">
				{{
					t('copyright-archives.import-count', '新建 {createCount} 个，替换 {replaceCount} 个。', {
						createCount: preview.entries.length - replacements,
						replaceCount: replacements,
					})
				}}
			</p>
		</div>
		<template #actions>
			<div class="flex justify-end gap-2">
				<Button type="quiet" :disabled="saving" @click="modal?.hide()">
					{{ t('copyright-archives.cancel', '取消') }}
				</Button>
				<Button type="colored" color="brand" :disabled="saving" @click="save">{{
					saving
						? t('copyright-archives.importing', '正在导入…')
						: t('copyright-archives.import', '导入档案')
				}}</Button>
			</div>
		</template>
	</NewModal>
</template>

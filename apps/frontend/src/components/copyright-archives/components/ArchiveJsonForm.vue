<script setup lang="ts">
import { Button, injectNotificationManager } from '@modrinth/ui'
import { computed, ref } from 'vue'

import { useAdminChinese } from '~/composables/admin-chinese'

import type { ArchiveInput } from '../types'
import { validateArchive } from '../validation'
import JsonEditor from './JsonEditor.vue'

const json = defineModel<string>({ required: true })
const props = defineProps<{
	editingId?: string
	persist: (entries: ArchiveInput[]) => Promise<boolean>
	saving: boolean
}>()
const emit = defineEmits<{ saved: []; cancel: [] }>()
const { addNotification } = injectNotificationManager()
const t = useAdminChinese()
const submitted = ref(false)
const parsedJson = computed(() => {
	try {
		const archive: unknown = JSON.parse(json.value)
		const errors = validateArchive(archive)
		if (errors.length) return { archive: null, error: errors.join(' ') }
		const input = archive as ArchiveInput
		if (input.id !== props.editingId) {
			return {
				archive: null,
				error: props.editingId ? '归档 ID 不得修改。' : '新建归档时请省略 ID。',
			}
		}
		return { archive: input, error: '' }
	} catch {
		return { archive: null, error: '请输入有效的单个归档 JSON 对象。' }
	}
})

async function save() {
	submitted.value = true
	if (props.saving) return
	if (!parsedJson.value.archive) {
		addNotification({
			title: t('copyright-archives.invalid-single', '版权档案无效'),
			text: parsedJson.value.error,
			type: 'error',
		})
		return
	}
	if (await props.persist([parsedJson.value.archive])) emit('saved')
}
</script>

<template>
	<div class="flex min-w-0 flex-col gap-3">
		<JsonEditor
			v-model="json"
			:label="t('copyright-archives.archive-json', '档案 JSON')"
			:disabled="saving"
			:error="submitted && !!parsedJson.error"
		/>
		<div class="flex flex-wrap items-center gap-2">
			<slot name="actions-start" />
			<div class="ml-auto flex gap-2">
				<Button type="quiet" :disabled="saving" @click="emit('cancel')">
					{{ t('copyright-archives.cancel', '取消') }}
				</Button>
				<Button type="colored" color="brand" :disabled="saving" @click="save">
					{{
						saving
							? t('copyright-archives.saving', '正在保存…')
							: editingId
								? t('copyright-archives.save-changes', '保存更改')
								: t('copyright-archives.add-archive', '添加档案')
					}}
				</Button>
			</div>
		</div>
	</div>
</template>

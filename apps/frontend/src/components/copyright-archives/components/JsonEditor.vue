<script setup lang="ts">
import { injectNotificationManager } from '@modrinth/ui'
import type { Ace } from 'ace-builds'
import { type Component, onMounted, ref, shallowRef } from 'vue'

import { useAdminChinese } from '~/composables/admin-chinese'

const json = defineModel<string>({ required: true })
defineProps<{ disabled: boolean; label: string; error?: boolean }>()
const t = useAdminChinese()
const editorComponent = shallowRef<Component | null>(null)
const loadFailed = ref(false)
const { addNotification } = injectNotificationManager()
const options: Partial<Ace.EditorOptions> = {
	useWorker: false,
	tabSize: 4,
	useSoftTabs: false,
	showFoldWidgets: true,
	highlightActiveLine: true,
}

onMounted(async () => {
	try {
		const [{ VAceEditor }] = await Promise.all([
			import('vue3-ace-editor'),
			import('@modrinth/ui/src/utils/ace-theme'),
		])
		await import('ace-builds/src-noconflict/mode-json')
		editorComponent.value = VAceEditor
	} catch {
		loadFailed.value = true
		addNotification({
			title: t('copyright-archives.editor-load-error', '加载 JSON 编辑器失败'),
			text: t('copyright-archives.editor-reload', '请刷新页面后重试。'),
			type: 'error',
		})
	}
})
</script>

<template>
	<div
		class="overflow-hidden rounded-xl border border-solid border-surface-4"
		:class="{ '!border-red': error }"
	>
		<component
			:is="editorComponent"
			v-if="editorComponent"
			v-model:value="json"
			lang="json"
			theme="modrinth"
			:aria-label="label"
			:readonly="disabled"
			:print-margin="false"
			:options="options"
			:style="{ height: 'min(28rem, 55vh)', fontSize: '0.875rem' }"
			class="ace-modrinth"
		/>
		<div v-else-if="loadFailed" class="p-4 text-secondary">
			{{ t('copyright-archives.editor-unavailable', 'JSON 编辑器不可用。') }}
		</div>
		<div v-else class="flex h-64 items-center justify-center text-secondary" role="status">
			{{ t('copyright-archives.editor-loading', '正在加载 JSON 编辑器…') }}
		</div>
	</div>
</template>

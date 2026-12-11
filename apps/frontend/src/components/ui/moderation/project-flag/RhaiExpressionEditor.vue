<template>
	<div
		class="overflow-hidden"
		:class="{ 'rounded-[20px] border border-solid border-surface-4': !frameless }"
	>
		<component
			:is="editorComponent"
			v-if="editorComponent"
			:value="model"
			lang="rhai"
			theme="modrinth"
			:print-margin="false"
			:options="editorOptions"
			:style="{ height: height ?? '20rem', fontSize: '0.875rem' }"
			class="ace-modrinth"
			@init="onEditorInit"
			@update:value="model = $event"
		/>
		<div
			v-else-if="loadFailed"
			role="alert"
			class="flex h-80 flex-col items-center justify-center gap-3 bg-bg-raised"
		>
			<p class="m-0 text-red">{{ t('rhai-editor-load-error', '无法加载 Rhai 编辑器。') }}</p>
			<Button @click="loadEditor">{{ t('retry', '重试') }}</Button>
		</div>
		<div
			v-else
			role="status"
			class="flex h-80 items-center justify-center gap-2 bg-bg-raised text-secondary"
		>
			<LoaderCircleIcon class="animate-spin" />
			{{ t('loading-rhai-editor', '正在加载 Rhai 编辑器……') }}
		</div>
	</div>
</template>

<script setup lang="ts">
import { LoaderCircleIcon } from '@modrinth/assets'
import { Button } from '@modrinth/ui'
import type { Ace } from 'ace-builds'
import { type Component, computed, onMounted, ref, shallowRef } from 'vue'

import { useModerationChinese } from '~/composables/moderation-chinese'

const t = useModerationChinese()
const model = defineModel<string>({ required: true })
const props = defineProps<{
	id: string
	disabled?: boolean
	frameless?: boolean
	height?: string
}>()
const editorComponent = shallowRef<Component | null>(null)
const languageOptions = shallowRef<Partial<Ace.EditorOptions>>({})
const loadFailed = ref(false)
const editorOptions = computed(() => ({
	...languageOptions.value,
	readOnly: props.disabled ?? false,
}))

async function loadEditor() {
	loadFailed.value = false
	try {
		await import('@modrinth/ui/src/utils/ace-theme.ts')
		const [{ VAceEditor }, { RHAI_EDITOR_OPTIONS }] = await Promise.all([
			import('vue3-ace-editor'),
			import('./ace-rhai'),
			import('ace-builds/src-noconflict/ext-language_tools'),
		])
		languageOptions.value = RHAI_EDITOR_OPTIONS
		editorComponent.value = VAceEditor
	} catch (error) {
		console.error('Failed to load the Rhai editor', error)
		loadFailed.value = true
	}
}

function onEditorInit(editor: Ace.Editor) {
	editor.session.setUseWrapMode(true)
	const input = editor.textInput.getElement()
	input.id = props.id
	input.setAttribute('aria-label', t('rhai-expression', 'Rhai 表达式'))
}

onMounted(loadEditor)
</script>

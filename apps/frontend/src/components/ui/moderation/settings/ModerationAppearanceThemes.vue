<script setup lang="ts">
import { DownloadIcon, FileIcon } from '@modrinth/assets'
import { Button, defineMessages, NewModal, Textarea, useVIntl } from '@modrinth/ui'
import { ref, useId } from 'vue'

import { useModerationAppearanceTheme, useModerationSettings } from '~/composables/moderation'
import { applyAppearance, exportAppearance, parseAppearance } from '~/helpers/moderation-appearance'

const settings = useModerationSettings()
const theme = useModerationAppearanceTheme()
const { formatMessage } = useVIntl()
const messages = defineMessages({
	import: {
		id: 'moderation.appearance.zh.import',
		defaultMessage: '导入主题',
	},
	export: {
		id: 'moderation.appearance.zh.export',
		defaultMessage: '导出主题',
	},
	json: { id: 'moderation.appearance.zh.json', defaultMessage: '主题 JSON' },
	importHelp: {
		id: 'moderation.appearance.zh.import-help',
		defaultMessage: '粘贴主题 JSON 或选择 JSON 文件，然后应用以预览外观。',
	},
	exportHelp: {
		id: 'moderation.appearance.zh.export-help',
		defaultMessage: '将外观复制为 JSON 或下载，以便分享或稍后导入。',
	},
	file: {
		id: 'moderation.appearance.zh.file',
		defaultMessage: '选择 JSON 文件',
	},
	download: {
		id: 'moderation.appearance.zh.download',
		defaultMessage: '下载 JSON',
	},
	copy: { id: 'moderation.appearance.zh.copy', defaultMessage: '复制 JSON' },
	copied: { id: 'moderation.appearance.zh.copied', defaultMessage: '已复制！' },
	apply: { id: 'moderation.appearance.zh.apply', defaultMessage: '应用主题' },
	invalid: {
		id: 'moderation.appearance.zh.invalid',
		defaultMessage:
			'主题无效。请使用版本 1 的审核外观导出数据，包含全部七个值、有效的十六进制颜色、不透明度 0–100 及边框宽度 0–8。',
	},
	fileError: {
		id: 'moderation.appearance.zh.file-error',
		defaultMessage: '无法读取此文件。请选择小于 64 KB 的 JSON 文件。',
	},
	copyError: {
		id: 'moderation.appearance.zh.copy-error',
		defaultMessage: '无法自动复制。请选中并复制下方的 JSON。',
	},
})
const root = ref<HTMLElement>()
const fileInput = ref<HTMLInputElement>()
const modal = ref<InstanceType<typeof NewModal>>()
const mode = ref<'import' | 'export'>('import')
const json = ref('')
const error = ref('')
const copied = ref(false)
const jsonId = useId()
function show(nextMode: 'import' | 'export') {
	mode.value = nextMode
	json.value = nextMode === 'export' ? exportAppearance(settings.value) : ''
	error.value = ''
	copied.value = false
	modal.value?.show()
}

function apply() {
	try {
		const values = parseAppearance(json.value)
		theme.value = { id: 'custom', values }
		applyAppearance(settings.value, values)
		modal.value?.hide()
	} catch {
		error.value = formatMessage(messages.invalid)
	}
}

async function readFile(event: Event) {
	const input = event.target as HTMLInputElement
	const file = input.files?.[0]
	input.value = ''
	if (!file) return
	error.value = ''
	try {
		if (file.size > 65536) throw new Error('size')
		json.value = await file.text()
	} catch {
		error.value = formatMessage(messages.fileError)
	}
}

async function copy() {
	try {
		const view = root.value?.ownerDocument.defaultView
		if (!view) return
		await view.navigator.clipboard.writeText(json.value)
		copied.value = true
	} catch {
		error.value = formatMessage(messages.copyError)
	}
}

function download() {
	const document = root.value?.ownerDocument
	const view = document?.defaultView
	if (!document || !view) return
	const url = view.URL.createObjectURL(new Blob([json.value], { type: 'application/json' }))
	const link = document.createElement('a')
	link.href = url
	link.download = 'modrinth-review-theme.json'
	link.click()
	view.setTimeout(() => view.URL.revokeObjectURL(url), 1000)
}
</script>

<template>
	<div ref="root" class="ml-auto shrink-0">
		<div class="flex flex-wrap gap-2">
			<Button size="sm" @click="show('import')">{{ formatMessage(messages.import) }}</Button>
			<Button size="sm" @click="show('export')">{{ formatMessage(messages.export) }}</Button>
		</div>
		<NewModal
			ref="modal"
			:header="formatMessage(messages[mode])"
			width="40rem"
			max-width="calc(100vw - 2rem)"
		>
			<div class="flex flex-col gap-4">
				<p class="m-0 text-secondary">
					{{ formatMessage(mode === 'import' ? messages.importHelp : messages.exportHelp) }}
				</p>
				<label :for="jsonId" class="font-semibold text-contrast">{{
					formatMessage(messages.json)
				}}</label>
				<Textarea
					:id="jsonId"
					v-model="json"
					:readonly="mode === 'export'"
					:rows="14"
					:spellcheck="false"
					resize="vertical"
					input-class="font-mono text-sm"
					:error="!!error"
					@input="error = ''"
				/>
				<p v-if="error" role="alert" class="m-0 text-sm text-red">
					{{ error }}
				</p>
				<div class="flex flex-wrap justify-end gap-2">
					<template v-if="mode === 'import'">
						<input
							ref="fileInput"
							type="file"
							accept=".json,application/json"
							class="hidden"
							:aria-label="formatMessage(messages.file)"
							@change="readFile"
						/>
						<Button @click="fileInput?.click()">
							<FileIcon aria-hidden="true" />
							{{ formatMessage(messages.file) }}
						</Button>
						<Button type="colored" color="brand" :disabled="!json.trim()" @click="apply">{{
							formatMessage(messages.apply)
						}}</Button>
					</template>
					<template v-else>
						<Button @click="download">
							<DownloadIcon aria-hidden="true" />
							{{ formatMessage(messages.download) }}
						</Button>
						<Button type="colored" color="brand" @click="copy">{{
							formatMessage(copied ? messages.copied : messages.copy)
						}}</Button>
					</template>
				</div>
			</div>
		</NewModal>
	</div>
</template>

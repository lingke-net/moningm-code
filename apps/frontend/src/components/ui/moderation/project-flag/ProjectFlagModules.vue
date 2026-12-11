<template>
	<div class="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(14rem,1fr)]">
		<RhaiExpressionEditor
			id="flag-module-script"
			v-model="form.script"
			class="universal-card !p-0"
			:disabled="busy || !editing"
			frameless
			height="max(36rem, calc(100vh - 18rem))"
			:aria-label="t('module-editor', '模块编辑器')"
		/>
		<aside
			class="universal-card flex min-w-0 flex-col gap-4"
			:aria-label="t('module-files', '模块文件')"
		>
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2 class="m-0 text-lg font-bold text-contrast">{{ t('modules', '模块') }}</h2>
				<Button
					type="colored"
					color="brand"
					icon-only
					:aria-label="t('create-module', '创建模块')"
					:title="t('create-module', '创建模块')"
					:disabled="busy || isPending || !!error"
					@click="create"
				>
					<PlusIcon />
				</Button>
			</div>
			<template v-if="editing">
				<label for="flag-module-name" class="font-semibold text-contrast">{{
					t('module-name', '模块名称')
				}}</label>
				<Input
					id="flag-module-name"
					v-model="form.name"
					:disabled="busy"
					placeholder="folder/module"
				/>
				<p class="m-0 text-sm text-secondary">
					{{ dirty ? t('unsaved-changes', '有未保存的更改') : t('saved', '已保存') }}
				</p>
				<p v-if="validationError" role="alert" class="m-0 text-sm text-red">
					{{ validationError }}
				</p>
				<p v-if="saveError" role="alert" class="m-0 whitespace-pre-wrap text-red">
					{{ t('save-module-error', '无法保存模块：{error}', { error: errorMessage(saveError) }) }}
				</p>
				<p v-if="deleteError" role="alert" class="m-0 whitespace-pre-wrap text-red">
					{{
						t('delete-module-error', '无法删除模块：{error}', { error: errorMessage(deleteError) })
					}}
				</p>
				<div class="flex flex-wrap gap-2">
					<Button
						type="colored"
						color="brand"
						:disabled="busy || !dirty || !!validationError || isPending || !!error"
						@click="confirmSave"
					>
						{{
							isSaving
								? t('saving-module', '保存中……')
								: original && original.name !== form.name
									? t('rename-and-save', '重命名并保存')
									: t('save', '保存')
						}}
					</Button>
					<Button :disabled="busy" @click="close">{{ t('close', '关闭') }}</Button>
					<Button
						v-if="original"
						type="colored"
						color="red"
						:disabled="busy"
						@click="confirmDelete"
						>{{ t('delete', '删除') }}</Button
					>
				</div>
			</template>
			<p v-else class="m-0 text-sm text-secondary">
				{{ t('select-or-create-module', '选择下方模块，或创建新模块。') }}
			</p>
			<p v-if="isPending" role="status" class="m-0">{{ t('loading-modules', '正在加载模块……') }}</p>
			<div v-if="error" role="alert" class="flex flex-col gap-2">
				<p class="m-0 text-red">
					{{ t('load-modules-error', '无法加载模块：{error}', { error: errorMessage(error) }) }}
				</p>
				<Button :disabled="isFetching" @click="refetch()">{{ t('retry', '重试') }}</Button>
			</div>
			<p v-if="data && !data.length" class="m-0 text-secondary">
				{{ t('no-modules', '暂无模块。') }}
			</p>
			<ProjectFlagModuleTree
				:names="names"
				:selected="original?.name ?? null"
				:disabled="busy"
				@select="select"
			/>
		</aside>
	</div>
</template>

<script setup lang="ts">
import { PlusIcon } from '@modrinth/assets'
import { Button, injectModrinthClient, Input } from '@modrinth/ui'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'

import { useModerationChinese } from '~/composables/moderation-chinese'

import ProjectFlagModuleTree from './ProjectFlagModuleTree.vue'
import RhaiExpressionEditor from './RhaiExpressionEditor.vue'

const t = useModerationChinese()
const api = injectModrinthClient().labrinth.project_flags_internal
const queryClient = useQueryClient()
type Module = Awaited<ReturnType<typeof api.getModule>>
const queryKey = ['moderation', 'project-flag', 'modules'] as const
const { data, isPending, error, isFetching, refetch } = useQuery({
	queryKey,
	queryFn: async () => {
		const modules: Module[] = []
		for (let offset = 0; ; offset += 200) {
			const page = await api.listModules({ limit: 200, offset })
			modules.push(...page)
			if (page.length < 200) return modules
		}
	},
})
const names = computed(() => data.value?.map((module) => module.name) ?? [])
const original = ref<Module | null>(null)
const editing = ref(false)
const form = reactive({ name: '', script: '' })
const dirty = computed(
	() =>
		editing.value &&
		(original.value
			? form.name !== original.value.name || form.script !== original.value.script
			: true),
)
const validationError = computed(() => {
	if (!form.name || Array.from(form.name).length > 1024)
		return t('module-name-length-error', '模块名称不能为空，且最多只能包含 1,024 个字符。')
	if (
		/[\\\0]/.test(form.name) ||
		form.name.split('/').some((part) => !part || part === '.' || part === '..')
	) {
		return t(
			'module-name-format-error',
			'请使用规范的斜杠分隔路径，不得包含空路径段、“.”、“..”、反斜杠或空字符。',
		)
	}
	if (form.name !== original.value?.name && names.value.includes(form.name))
		return t('duplicate-module-name-error', '已存在同名模块。')
	if (Array.from(form.script).length > 65535) {
		return t('module-script-length-error', '脚本最多可包含 65,535 个字符。')
	}
	return ''
})
const {
	mutate: save,
	isPending: isSaving,
	error: saveError,
	reset: resetSave,
} = useMutation({
	mutationFn: ({ name, module }: { name: string | null; module: Module }) =>
		name === null ? api.createModule(module) : api.updateModule(name, module),
	retry: false,
	onSuccess: async (_, { module }) => {
		original.value = { ...module }
		await queryClient.invalidateQueries({ queryKey: ['moderation', 'project-flag'] })
	},
})
const {
	mutate: remove,
	isPending: isDeleting,
	error: deleteError,
	reset: resetDelete,
} = useMutation({
	mutationFn: (name: string) => api.deleteModule(name),
	retry: false,
	onSuccess: async () => {
		editing.value = false
		original.value = null
		Object.assign(form, { name: '', script: '' })
		await queryClient.invalidateQueries({ queryKey: ['moderation', 'project-flag'] })
	},
})
const busy = computed(() => isSaving.value || isDeleting.value)
function canLeave() {
	return (
		!busy.value &&
		(!dirty.value || window.confirm(t('discard-module-changes', '放弃尚未保存的模块更改吗？')))
	)
}
function resetErrors() {
	resetSave()
	resetDelete()
}
function select(name: string) {
	if (original.value?.name === name || !canLeave()) return
	const module = data.value?.find((entry) => entry.name === name)
	if (!module) return
	resetErrors()
	original.value = { ...module }
	Object.assign(form, module)
	editing.value = true
}
function create() {
	if (!canLeave()) return
	resetErrors()
	original.value = null
	Object.assign(form, { name: '', script: '' })
	editing.value = true
}
function close() {
	if (!canLeave()) return
	editing.value = false
	original.value = null
	Object.assign(form, { name: '', script: '' })
	resetErrors()
}
function confirmSave() {
	if (busy.value || !dirty.value || validationError.value) return
	if (!original.value) {
		save({ name: null, module: { ...form } })
		return
	}
	const action =
		original.value.name !== form.name
			? t('confirm-rename-module', '将模块“{oldName}”重命名为“{name}”并保存更改吗？', {
					oldName: original.value.name,
					name: form.name,
				})
			: t('confirm-save-module', '保存模块“{name}”的更改吗？', { name: form.name })
	if (window.confirm(action)) save({ name: original.value?.name ?? null, module: { ...form } })
}
function confirmDelete() {
	if (busy.value || !original.value) return
	if (
		window.confirm(
			dirty.value
				? t(
						'confirm-delete-module-with-changes',
						'确定删除模块“{name}”吗？此操作无法撤销，未保存的更改也会一并丢弃。',
						{ name: original.value.name },
					)
				: t('confirm-delete-module', '确定删除模块“{name}”吗？此操作无法撤销。', {
						name: original.value.name,
					}),
		)
	)
		remove(original.value.name)
}
function beforeUnload(event: BeforeUnloadEvent) {
	if (!dirty.value && !busy.value) return
	event.preventDefault()
	event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', beforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))
onBeforeRouteLeave(() => canLeave())
onBeforeRouteUpdate(() => canLeave())
function errorMessage(value: unknown) {
	if (value && typeof value === 'object' && 'data' in value) {
		const data = value.data
		if (
			data &&
			typeof data === 'object' &&
			'description' in data &&
			typeof data.description === 'string'
		) {
			return data.description
		}
	}
	return value instanceof Error ? value.message : t('please-try-again', '请重试。')
}
</script>

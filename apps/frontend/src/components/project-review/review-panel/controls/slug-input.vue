<template>
	<div class="flex flex-col gap-2">
		<Input
			ref="input"
			:model-value="modelValue"
			:placeholder="placeholder"
			:disabled="disabled"
			:aria-label="label"
			:aria-required="required"
			:aria-describedby="status ? statusId : undefined"
			autocapitalize="none"
			:spellcheck="false"
			@update:model-value="emit('update:model-value', String($event ?? ''))"
		/>
		<p
			v-if="status"
			:id="statusId"
			class="m-0 text-sm"
			:class="status.type === 'error' ? 'text-red' : 'text-secondary'"
			role="status"
		>
			{{ status.message }}
		</p>
		<div v-if="suggestions.length" class="flex flex-wrap items-center gap-2">
			<span class="text-sm text-secondary">建议：</span>
			<TagItem
				v-for="suggestion in suggestions"
				:key="suggestion"
				:action="disabled ? undefined : () => emit('update:model-value', suggestion)"
				@mousedown.prevent
			>
				<CheckIcon v-if="suggestion === slug" aria-hidden="true" />
				{{ suggestion }}
			</TagItem>
		</div>
	</div>
</template>

<script setup lang="ts">
import { CheckIcon } from '@modrinth/assets'
import { isValidProjectSlug } from '@modrinth/moderation/src/utils'
import { injectModrinthClient, Input, TagItem } from '@modrinth/ui'
import { useQuery } from '@tanstack/vue-query'
import { refDebounced } from '@vueuse/core'
import { computed, ref, useId, watch } from 'vue'

import { useProjectSlugSuggestions } from '~/composables/project-slug-suggestions'
import { projectQueryOptions } from '~/composables/queries/project'
import { injectProjectReviewPageContext } from '~/providers/project-review'

const props = defineProps<{
	modelValue: string
	label: string
	placeholder?: string
	disabled?: boolean
	required?: boolean
}>()
const emit = defineEmits<{
	'update:model-value': [value: string]
}>()
const input = ref<InstanceType<typeof Input> | null>(null)
defineExpose({ focus: () => input.value?.focus() })

const statusId = `${useId()}-status`
const client = injectModrinthClient()
const { project, members } = injectProjectReviewPageContext()
const slug = computed(() => props.modelValue.toLowerCase())
const ownerUsername = computed(
	() => (members.value.find((member) => member.is_owner) ?? members.value[0])?.user.username,
)
const { suggestions: availableSuggestions } = useProjectSlugSuggestions({
	title: () => project.value?.name ?? '',
	username: ownerUsername,
	currentProjectId: () => project.value?.id,
	enabled: () => !props.disabled,
})
const suggestions = computed(() =>
	availableSuggestions.value.filter(
		(suggestion) => suggestion !== project.value?.slug?.toLowerCase(),
	),
)
const isSuggestion = computed(() => suggestions.value.includes(slug.value))
const checkedSlug = refDebounced(slug, 300)
const availability = useQuery(
	computed(() => ({
		...projectQueryOptions.slugAvailability(checkedSlug.value, project.value?.id ?? '', client),
		enabled:
			!props.disabled &&
			!!project.value &&
			!isSuggestion.value &&
			isValidProjectSlug(checkedSlug.value) &&
			checkedSlug.value === slug.value &&
			checkedSlug.value !== project.value.slug?.toLowerCase(),
	})),
)
const resolvedStatus = computed(() => {
	if (!slug.value) return undefined
	if (isSuggestion.value) return { type: 'success', message: '此项目 URL 可用。' }
	if (!isValidProjectSlug(slug.value))
		return {
			type: 'error',
			message: '请使用 3–64 个字母、数字、句点、下划线或连字符。',
		}
	if (slug.value === project.value?.slug?.toLowerCase())
		return {
			type: 'error',
			message: '请选择与当前项目 URL 不同的 URL。',
		}
	if (checkedSlug.value !== slug.value) return undefined
	if (availability.isError.value)
		return {
			type: 'error',
			message: '无法检查 URL 是否可用，请重试。',
		}
	if (availability.data.value === true) return { type: 'success', message: '此项目 URL 可用。' }
	if (availability.data.value === false) return { type: 'error', message: '此项目 URL 已被占用。' }
	return undefined
})
const status = ref<typeof resolvedStatus.value>()
watch(
	[resolvedStatus, slug],
	([value, currentSlug]) => {
		if (!currentSlug) status.value = undefined
		else if (value) status.value = value
	},
	{ immediate: true },
)
</script>

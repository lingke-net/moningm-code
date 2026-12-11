<script setup lang="ts">
import { PinIcon, RotateCounterClockwiseIcon, SearchIcon, XIcon } from '@modrinth/assets'
import { moderationSettings } from '@modrinth/moderation'
import {
	defineMessage,
	defineMessages,
	IconButton,
	Input,
	IntlFormatted,
	type MessageDescriptor,
	Toggle,
	useVIntl,
} from '@modrinth/ui'
import { computed, ref, useId } from 'vue'

import ActionButton from '~/components/project-review/review-panel/controls/action-button.vue'
import Highlight from '~/components/project-review/review-panel/highlight.vue'
import { useFloatingReviewPanelAppearance } from '~/composables/floating-review-panel-appearance'
import { useModerationAppearanceTheme, useModerationSettings } from '~/composables/moderation'
import { appearanceFields } from '~/helpers/moderation-appearance'

import ModerationAppearanceThemes from './ModerationAppearanceThemes.vue'
import ModerationColorSetting from './ModerationColorSetting.vue'

defineProps<{
	embedded?: boolean
}>()

const { formatMessage } = useVIntl()
const search = ref('')
const settingsId = useId()
const messages = defineMessages({
	search: {
		id: 'moderation.settings.zh.appearance.search',
		defaultMessage: '搜索设置…',
	},
	noResults: {
		id: 'moderation.settings.zh.appearance.no-results',
		defaultMessage: '没有符合搜索条件的设置。',
	},
	panelAppearance: {
		id: 'moderation.settings.zh.appearance.panel-appearance',
		defaultMessage: '审核面板外观',
	},
	highlights: {
		id: 'moderation.settings.zh.appearance.highlights',
		defaultMessage: '高亮',
	},
	floatingPanel: {
		id: 'moderation.settings.zh.appearance.floating-panel',
		defaultMessage: '浮动审核面板',
	},
	issueToggles: {
		id: 'moderation.settings.zh.appearance.issue-toggles',
		defaultMessage: '问题切换按钮',
	},
	controlLabel: {
		id: 'moderation.settings.zh.appearance.control-label',
		defaultMessage: '{section}：{setting}',
	},
	defaultValue: {
		id: 'moderation.settings.zh.appearance.default-value',
		defaultMessage: '默认值：<value></value>',
	},
	on: { id: 'moderation.settings.zh.appearance.on', defaultMessage: '开启' },
	off: { id: 'moderation.settings.zh.appearance.off', defaultMessage: '关闭' },
	themeDefault: {
		id: 'moderation.settings.zh.appearance.theme-default',
		defaultMessage: '主题橙色',
	},
	themeBorder: {
		id: 'moderation.settings.zh.appearance.theme-border',
		defaultMessage: '主题橙色（25% 不透明度）',
	},
	reset: {
		id: 'moderation.settings.zh.appearance.reset',
		defaultMessage: '重置为默认值',
	},
	highlightPreview: {
		id: 'moderation.settings.zh.appearance.highlight-preview',
		defaultMessage: '审核高亮预览',
	},
	issueTogglePreview: {
		id: 'moderation.settings.zh.appearance.issue-toggle-preview',
		defaultMessage: '问题切换预览',
	},
	floatingPanelPreview: {
		id: 'moderation.settings.zh.appearance.floating-panel-preview',
		defaultMessage: '浮动面板预览',
	},
	previewMissingInformation: {
		id: 'moderation.settings.zh.appearance.preview-missing-information',
		defaultMessage: '缺少信息',
	},
	previewIncorrectFormatting: {
		id: 'moderation.settings.zh.appearance.preview-incorrect-formatting',
		defaultMessage: '格式不正确',
	},
	previewNonEnglish: {
		id: 'moderation.settings.zh.appearance.preview-non-english',
		defaultMessage: '非英语内容',
	},
})
const settingTranslations: Record<string, { title: string; description: string }> = {
	'show-floating-panel-field-hover-highlight': {
		title: '突出显示审核区域',
		description: '鼠标悬停在审核区域或其浮动审核面板上时突出显示该区域。',
	},
	'show-inline-panel-hover-highlight': {
		title: '突出显示内嵌审核面板',
		description: '鼠标悬停或与内嵌审核面板交互时，为其添加背景高亮。',
	},
	'review-highlight-color': {
		title: '颜色',
		description: '已审核字段、内嵌审核面板和导航闪烁效果所使用的颜色。',
	},
	'review-highlight-opacity': {
		title: '不透明度',
		description: '审核高亮的背景不透明度。导航闪烁效果使用其两倍不透明度，最高为 100%。',
	},
	'issue-toggle-color': {
		title: '选中颜色',
		description: '已选中或部分选中的问题按钮颜色，并带有 25% 的背景色调。',
	},
	'floating-review-panel-border-color': {
		title: '边框颜色',
		description: '浮动审核面板的边框颜色。',
	},
	'floating-review-panel-background': {
		title: '背景',
		description: '浮动审核面板的背景色调。',
	},
	'floating-review-panel-background-opacity': {
		title: '不透明度',
		description: '浮动审核面板背景色调的不透明度。',
	},
	'floating-review-panel-border-width': {
		title: '边框宽度',
		description: '浮动审核面板的边框宽度。设为 0 可隐藏边框。',
	},
}
const general = moderationSettings.General

function createPreviewIssues() {
	return [
		{ label: messages.previewMissingInformation, selected: false },
		{ label: messages.previewIncorrectFormatting, selected: true },
		{ label: messages.previewNonEnglish, selected: false },
	]
}

const previewIssues = ref({
	[general.ReviewHighlightOpacity.id]: createPreviewIssues(),
	[general.FloatingReviewPanelBorderWidth.id]: createPreviewIssues(),
	[general.IssueToggleColor.id]: createPreviewIssues(),
})
const groups = [
	{
		id: 'highlight-options',
		title: messages.highlights,
		settings: [general.ShowFloatingPanelFieldHoverHighlight, general.ShowInlinePanelHoverHighlight],
	},
	{
		id: 'highlights',
		title: messages.highlights,
		settings: [general.ReviewHighlightColor, general.ReviewHighlightOpacity],
	},
	{
		id: 'floating-review-panel',
		title: messages.floatingPanel,
		settings: [
			general.FloatingReviewPanelBorderColor,
			general.FloatingReviewPanelBackground,
			general.FloatingReviewPanelBackgroundOpacity,
			general.FloatingReviewPanelBorderWidth,
		],
	},
	{
		id: 'issue-toggles',
		title: messages.issueToggles,
		settings: [general.IssueToggleColor],
	},
]

const filteredGroups = computed(() => {
	const query = search.value.trim().toLocaleLowerCase()
	return groups
		.map((group) => ({
			...group,
			settings: group.settings
				.map((setting) => {
					const translation = settingTranslations[setting.id]
					if (!translation)
						throw new Error(`Missing Chinese moderation appearance translation: ${setting.id}`)
					return {
						...setting,
						title: formatMessage(
							defineMessage({
								id: `moderation.settings.zh.appearance.setting.${setting.id}.title`,
								defaultMessage: translation.title,
							}),
						),
						description: formatMessage(
							defineMessage({
								id: `moderation.settings.zh.appearance.setting.${setting.id}.description`,
								defaultMessage: translation.description,
							}),
						),
					}
				})
				.filter((setting) =>
					[formatMessage(group.title), setting.title, setting.description].some((text) =>
						text.toLocaleLowerCase().includes(query),
					),
				),
		}))
		.filter((group) => group.settings.length)
})

function controlLabel(section: MessageDescriptor, setting: string) {
	return formatMessage(messages.controlLabel, {
		section: formatMessage(section),
		setting,
	})
}

function defaultLabel(setting: (typeof groups)[number]['settings'][number]) {
	if (setting.type === 'color') {
		return formatMessage(
			setting.id === general.FloatingReviewPanelBorderColor.id
				? messages.themeBorder
				: messages.themeDefault,
		)
	}
	if (setting.type === 'toggle') return formatMessage(setting.default ? messages.on : messages.off)
	return `${setting.default}${setting.unit ?? ''}`
}

const configuredSettings = useModerationSettings()
const selectedTheme = useModerationAppearanceTheme()
function resetValue(setting: (typeof groups)[number]['settings'][number]) {
	const key = (Object.keys(appearanceFields) as (keyof typeof appearanceFields)[]).find(
		(key) => appearanceFields[key].id === setting.id,
	)
	return key ? selectedTheme.value.values[key] : setting.default
}
const { style: floatingPanelStyle } = useFloatingReviewPanelAppearance()
</script>

<template>
	<div :class="{ 'universal-card': !embedded }">
		<div class="mb-2.5 flex flex-wrap items-center justify-between gap-2">
			<h2 class="m-0 text-2xl">
				{{ formatMessage(messages.panelAppearance) }}
			</h2>
			<ModerationAppearanceThemes />
		</div>
		<Input
			v-model="search"
			type="search"
			:icon="SearchIcon"
			:placeholder="formatMessage(messages.search)"
			:aria-label="formatMessage(messages.search)"
			class="w-full"
		/>
		<p v-if="!filteredGroups.length" class="text-secondary" role="status">
			{{ formatMessage(messages.noResults) }}
		</p>
		<section
			v-for="group in filteredGroups"
			:key="group.id"
			:aria-labelledby="group.id === 'highlight-options' ? undefined : `${settingsId}-${group.id}`"
			class="mt-8"
		>
			<h3
				v-if="group.id !== 'highlight-options'"
				:id="`${settingsId}-${group.id}`"
				class="mb-6 text-xl font-semibold"
			>
				{{ formatMessage(group.title) }}
			</h3>
			<div class="flex flex-col gap-6">
				<div
					v-for="setting in group.settings"
					:key="setting.id"
					class="flex flex-row flex-wrap items-center justify-between gap-2"
				>
					<div class="min-w-0 flex-1">
						<span class="mb-2.5 block font-semibold text-contrast">{{ setting.title }}</span>
						<span class="block text-secondary">{{ setting.description }}</span>
						<span
							v-if="
								setting.id === general.ShowFloatingPanelFieldHoverHighlight.id ||
								setting.id === general.ShowInlinePanelHoverHighlight.id
							"
							class="mt-2.5 block text-xs text-secondary"
						>
							<IntlFormatted :message-id="messages.defaultValue">
								<template #value>
									<span
										class="font-medium"
										:class="{
											'text-green': setting.type === 'toggle' && setting.default,
											'text-red': setting.type === 'toggle' && !setting.default,
											'italic opacity-50': setting.default === '',
										}"
										>{{ defaultLabel(setting) }}</span
									>
								</template>
							</IntlFormatted>
						</span>
					</div>

					<ModerationColorSetting
						v-if="setting.type === 'color'"
						:label="controlLabel(group.title, setting.title)"
						:default-label="defaultLabel(setting)"
						:reset-value="String(resetValue(setting))"
						default-color="var(--color-orange)"
						:model-value="configuredSettings.get(setting)"
						@update:model-value="(value) => configuredSettings.set(setting, value)"
					/>
					<div v-if="setting.type === 'number'" class="flex shrink-0 items-center gap-2">
						<Input
							type="number"
							clamp
							class="w-24"
							:aria-label="controlLabel(group.title, setting.title)"
							:model-value="configuredSettings.get(setting)"
							:min="setting.min"
							:max="setting.max"
							:step="setting.step"
							@update:model-value="
								(value) =>
									configuredSettings.set(setting, value === undefined ? undefined : Number(value))
							"
						>
							<template #trailing>
								<span class="text-secondary">{{ setting.unit }}</span>
							</template>
						</Input>
						<IconButton
							v-tooltip="formatMessage(messages.reset)"
							type="quiet"
							size="sm"
							:circular="false"
							:label="formatMessage(messages.reset)"
							:disabled="configuredSettings.get(setting) === resetValue(setting)"
							@click="configuredSettings.set(setting, Number(resetValue(setting)))"
						>
							<RotateCounterClockwiseIcon aria-hidden="true" />
						</IconButton>
					</div>
					<div
						v-if="
							setting.id === general.ReviewHighlightOpacity.id ||
							setting.id === general.IssueToggleColor.id
						"
						class="mt-4 box-border flex w-full flex-col gap-2.5 rounded-xl bg-surface-2"
					>
						<Highlight
							active
							:enabled="setting.id === general.ReviewHighlightOpacity.id"
							layer="behind"
						>
							<p class="m-0 font-semibold text-contrast">
								{{
									formatMessage(
										setting.id === general.IssueToggleColor.id
											? messages.issueTogglePreview
											: messages.highlightPreview,
									)
								}}
							</p>
							<div class="flex flex-wrap gap-1.5">
								<ActionButton
									v-for="issue in previewIssues[setting.id]"
									:key="issue.label.id"
									v-model="issue.selected"
									:color="configuredSettings.get(general.IssueToggleColor)"
									:label="formatMessage(issue.label)"
								/>
							</div>
						</Highlight>
					</div>
					<div
						v-if="setting.id === general.FloatingReviewPanelBorderWidth.id"
						class="mt-4 box-border flex w-full flex-col gap-2 rounded-xl border-solid p-2.5 pb-3 text-sm text-primary"
						:style="floatingPanelStyle"
					>
						<div class="flex items-center justify-between gap-3">
							<p class="m-0 font-semibold text-contrast">
								{{ formatMessage(messages.floatingPanelPreview) }}
							</p>
							<div class="flex items-center gap-3 text-secondary" aria-hidden="true">
								<PinIcon class="size-4" />
								<XIcon class="size-4" />
							</div>
						</div>
						<div class="flex flex-wrap gap-1.5">
							<ActionButton
								v-for="issue in previewIssues[setting.id]"
								:key="issue.label.id"
								v-model="issue.selected"
								:color="configuredSettings.get(general.IssueToggleColor)"
								:label="formatMessage(issue.label)"
							/>
						</div>
					</div>

					<Toggle
						v-if="setting.type === 'toggle'"
						:aria-label="controlLabel(group.title, setting.title)"
						:model-value="configuredSettings.get(setting)"
						class="shrink-0"
						@update:model-value="(value) => configuredSettings.set(setting, value)"
					/>
				</div>
			</div>
		</section>
	</div>
</template>

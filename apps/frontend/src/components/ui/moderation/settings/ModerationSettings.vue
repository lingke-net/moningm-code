<script setup lang="ts">
import { SearchIcon } from '@modrinth/assets'
import { moderationSettings } from '@modrinth/moderation'
import {
	Button,
	Combobox,
	defineMessage,
	defineMessages,
	Input,
	Textarea,
	Toggle,
	useVIntl,
} from '@modrinth/ui'
import { computed, ref, useId } from 'vue'

import { useModerationSettings } from '~/composables/moderation'

const props = defineProps<{
	embedded?: boolean
	techReview?: boolean
	section?: 'public-pages' | 'general'
}>()

const localhostHostname = 'localhost:3000'

const search = ref('')
const settingsId = useId()
const { formatMessage } = useVIntl()
const general = moderationSettings.General
const messages = defineMessages({
	techReviewSettings: {
		id: 'moderation.settings.zh.tech-review-settings',
		defaultMessage: '技术审核设置',
	},
	publicPagesAndHosts: {
		id: 'moderation.settings.zh.public-pages-and-hosts',
		defaultMessage: '公开页面和主机',
	},
	generalSettings: { id: 'moderation.settings.zh.general-settings', defaultMessage: '常规设置' },
	search: { id: 'moderation.settings.zh.search', defaultMessage: '搜索设置…' },
	noResults: {
		id: 'moderation.settings.zh.no-results',
		defaultMessage: '没有符合搜索条件的设置。',
	},
	defaultValue: { id: 'moderation.settings.zh.default-value', defaultMessage: '默认值：' },
	on: { id: 'moderation.settings.zh.on', defaultMessage: '开启' },
	off: { id: 'moderation.settings.zh.off', defaultMessage: '关闭' },
	none: { id: 'moderation.settings.zh.none', defaultMessage: '无' },
	workflow: { id: 'moderation.settings.zh.group.workflow', defaultMessage: '审核流程与队列' },
	panels: { id: 'moderation.settings.zh.group.panels', defaultMessage: '面板' },
	techReview: { id: 'moderation.settings.zh.group.tech-review', defaultMessage: '技术审核' },
	codeViewer: { id: 'moderation.settings.zh.group.code-viewer', defaultMessage: '代码查看器' },
	appearance: { id: 'moderation.settings.zh.group.appearance', defaultMessage: '外观' },
	queueBar: { id: 'moderation.settings.zh.group.queue-bar', defaultMessage: '队列栏' },
	shortcuts: { id: 'moderation.settings.zh.group.shortcuts', defaultMessage: '编辑器与快捷键提示' },
	projectPages: {
		id: 'moderation.settings.zh.group.project-pages',
		defaultMessage: '公开页面和主机',
	},
	debug: { id: 'moderation.settings.zh.group.debug', defaultMessage: '调试设置' },
	enterWords: {
		id: 'moderation.settings.zh.enter-words',
		defaultMessage: '输入词语，以逗号或换行分隔',
	},
	setHostname: {
		id: 'moderation.settings.zh.set-hostname',
		defaultMessage: '设为 {hostname}',
	},
	above: { id: 'moderation.settings.zh.above', defaultMessage: '上方' },
	below: { id: 'moderation.settings.zh.below', defaultMessage: '下方' },
})
const settingTranslations: Record<string, { title: string; description: string }> = {
	'tech-review-highlight-words': {
		title: '全局追踪匹配',
		description:
			'在所有技术审核源码查看器中以紫色突出显示这些词语。请用逗号或换行分隔。匹配时不区分大小写，也会匹配词语的一部分。Java 类路径只使用最后一个类名。',
	},
	'wrap-tech-review-code': {
		title: '技术审核代码自动换行',
		description: '在技术审核中自动换行，使较长的源码行适应代码查看器。',
	},
	'tech-review-scroll-timing': {
		title: '滚动过渡时间',
		description: '滚动过渡的大致稳定时间。数值越大，滚动越慢。设为 0 可立即跳转。',
	},
	'tech-review-mode': {
		title: '技术审核模式',
		description: '显示通过和拒绝控件，并在技术审核时将讨论移至追踪内容下方。',
	},
	'open-tech-review-tab-by-default': {
		title: '默认打开技术审核标签页',
		description: '进入技术审核模式或以该模式打开项目时，自动打开“技术审核”标签页。',
	},
	'show-creator-stats-on-public-pages': {
		title: '在公开页面显示用户审核统计',
		description: '为工作人员在项目、个人资料、组织和合集页面显示项目状态数量及账号限制。',
	},
	'sort-disclosures-by-active-first': {
		title: '优先显示有效披露',
		description: '在项目审核中将有效披露排在无效披露之前。',
	},
	'gallery-columns': {
		title: '图库列数',
		description: '设置项目审核中图库显示的列数，不受面板宽度影响。',
	},
	'show-all-issue-controls': {
		title: '始终显示问题控件',
		description: '无论可见性条件如何，都在问题菜单中显示所有问题控件。',
	},
	'send-issues-as-thread-message': {
		title: '将问题作为讨论串消息发送',
		description: '将选中的问题作为讨论串消息发送，而不是创建可跟踪的问题。',
	},
	'auto-go-next-on-review-outcome': {
		title: '审核后自动转到下一个项目',
		description: '成功批准、暂缓或拒绝项目后，自动前往队列中的下一个项目。',
	},
	'hide-markdown-formatting-buttons': {
		title: '隐藏 Markdown 格式按钮',
		description: '在项目审核的所有 Markdown 编辑器上方隐藏格式按钮。',
	},
	'enable-delayed-hover-message-previews': {
		title: '启用延迟悬停消息预览',
		description: '将鼠标悬停在问题切换按钮上时显示问题卡片预览。',
	},
	'show-shortcut-keybind-hints': {
		title: '显示快捷键提示',
		description: '在审核标签页上显示键盘快捷键提示。',
	},
	'show-toggle-issue-button-shortcut-hint': {
		title: '显示问题切换按钮快捷键提示',
		description: '在问题切换按钮上显示数字键快捷键提示。',
	},
	'link-info-placement': {
		title: '链接信息面板位置',
		description: '选择在项目审核中将链接信息显示在链接上方还是下方。',
	},
	'private-message-highlight': {
		title: '突出显示私信和问题历史',
		description: '为讨论串中的私信和问题历史添加背景高亮。',
	},
	'expand-version-details-by-default': {
		title: '默认展开版本详情',
		description: '在项目审核中自动展开最新版本的“详情”部分。',
	},
	'expand-version-dependencies-by-default': {
		title: '默认展开版本依赖项',
		description: '在项目审核中查看版本详情时自动展开依赖项。',
	},
	'expand-version-changelog-by-default': {
		title: '默认展开版本更新日志',
		description: '在项目审核中查看版本详情时自动展开更新日志。',
	},
	'show-modpack-loader-suffix': {
		title: '标记整合包加载器',
		description: '在项目审核中，为来自整合包加载器的加载器徽标添加“(MPK)”后缀。',
	},
	'slicer-button-in-versions': {
		title: '在版本表格和页面中显示 Slicer 按钮',
		description: '为工作人员在公开版本列表和版本页面上显示 Slicer 按钮。',
	},
	'alternative-hostname': {
		title: '备用主机名',
		description:
			'在生产或预发布环境中使用此主机执行“打开当前页面”快捷操作。请输入主机名或 HTTP(S) URL，例如 localhost:3000。',
	},
	'checklist-always-allow-keybinds': {
		title: '启用项目页面快捷键',
		description: '在公开项目页面上使用审核复制快捷键。',
	},
	'checklist-ignore-conditions': {
		title: '包含不再等待审核的项目',
		description: '允许队列导航包含不再等待审核的项目。',
	},
	'show-project-review-timer': {
		title: '显示项目审核计时器',
		description: '在项目审核队列栏中显示计时器，指示当前项目已审核的时长。',
	},
	'project-review-timer-warning': {
		title: '项目审核计时器警告阈值',
		description:
			'计时器变红前显示的最长秒数。设为 0 可关闭警告。达到时限的 50% 后，计时器会变为橙色。',
	},
}

function chineseMessage(id: string, defaultMessage: string) {
	return formatMessage(
		defineMessage({
			id: `moderation.settings.zh.${id}`,
			defaultMessage,
		}),
	)
}

function localizedSetting(setting: (typeof general)[keyof typeof general]) {
	const translation = settingTranslations[setting.id]
	if (!translation) throw new Error(`Missing Chinese moderation setting translation: ${setting.id}`)
	return {
		title: chineseMessage(`setting.${setting.id}.title`, translation.title),
		description: chineseMessage(`setting.${setting.id}.description`, translation.description),
	}
}

const groups = [
	{
		id: 'workflow',
		title: messages.workflow,
		settings: [
			general.AutoGoNextOnReviewOutcome,
			general.IncludeNonProcessingProjects,
			general.SendIssuesAsThreadMessage,
		],
	},
	{
		id: 'panels',
		title: messages.panels,
		settings: [general.LinkInfoPlacement],
	},
	{
		id: 'tech-review',
		title: messages.techReview,
		settings: [general.TechReviewMode, general.OpenTechReviewTabByDefault],
	},
	{
		id: 'tech-review-code',
		title: messages.codeViewer,
		settings: [
			general.WrapTechReviewCode,
			general.TechReviewHighlightWords,
			general.TechReviewScrollTiming,
		],
	},
	{
		id: 'appearance',
		title: messages.appearance,
		settings: [
			general.GalleryColumns,
			general.SortDisclosuresByActiveFirst,
			general.ExpandVersionDetailsByDefault,
			general.ExpandVersionDependenciesByDefault,
			general.ExpandVersionChangelogByDefault,
			general.ShowModpackLoaderSuffix,
			general.EnableDelayedHoverMessagePreviews,
			general.PrivateMessageHighlight,
		],
	},
	{
		id: 'queue-bar',
		title: messages.queueBar,
		settings: [general.ShowProjectReviewTimer, general.ProjectReviewTimerWarning],
	},
	{
		id: 'shortcuts',
		title: messages.shortcuts,
		settings: [
			general.HideMarkdownFormattingButtons,
			general.ShowShortcutKeybindHints,
			general.ShowToggleIssueButtonShortcutHint,
		],
	},
	{
		id: 'project-pages',
		title: messages.projectPages,
		settings: [
			general.ShowCreatorStatsOnPublicPages,
			general.EnableProjectKeybinds,
			general.SlicerButtonInVersions,
			general.AlternativeHostname,
		],
	},
	{
		id: 'debug',
		title: messages.debug,
		settings: [general.ShowAllIssueControls],
	},
]

const filteredGroups = computed(() => {
	const query = search.value.trim().toLowerCase()
	return groups
		.filter(
			(group) => ['tech-review', 'tech-review-code'].includes(group.id) === !!props.techReview,
		)
		.filter((group) => {
			if (props.section === 'public-pages') return group.id === 'project-pages'
			if (props.section === 'general') return group.id !== 'project-pages'
			return true
		})
		.map((group) => ({
			...group,
			title: formatMessage(group.title),
			settings: group.settings
				.map((setting) => ({ ...setting, ...localizedSetting(setting) }))
				.filter((setting) =>
					[formatMessage(group.title), setting.title, setting.description].some((text) =>
						text.toLowerCase().includes(query),
					),
				),
		}))
		.filter((group) => group.settings.length)
})

function defaultLabel(setting: (typeof groups)[number]['settings'][number]) {
	if (setting.type === 'toggle') return formatMessage(setting.default ? messages.on : messages.off)
	if (setting.type === 'number')
		return `${setting.default}${setting.unit ? ` ${setting.unit}` : ''}`
	if (setting.type === 'enum')
		return setting.id === general.LinkInfoPlacement.id
			? formatMessage(setting.default === 'above' ? messages.above : messages.below)
			: (setting.entries.find((entry) => entry.value === setting.default)?.label ?? setting.default)
	return setting.default || formatMessage(messages.none)
}

const configuredSettings = useModerationSettings()
</script>

<template>
	<div :class="{ 'universal-card': !embedded }">
		<h2 class="m-0 mb-2.5 text-2xl">
			{{
				techReview
					? formatMessage(messages.techReviewSettings)
					: section === 'public-pages'
						? formatMessage(messages.publicPagesAndHosts)
						: formatMessage(messages.generalSettings)
			}}
		</h2>
		<Input
			v-if="section !== 'public-pages'"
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
			:aria-labelledby="section === 'public-pages' ? undefined : `${settingsId}-${group.id}`"
			:class="section === 'public-pages' ? 'mt-6' : 'mt-8'"
		>
			<h3
				v-if="section !== 'public-pages'"
				:id="`${settingsId}-${group.id}`"
				class="mb-6 text-xl font-semibold"
			>
				{{ group.title }}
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
						<span class="mt-2.5 block text-xs text-secondary">
							{{ formatMessage(messages.defaultValue) }}
							<span
								class="font-medium"
								:class="{
									'text-green': setting.type === 'toggle' && setting.default,
									'text-red': setting.type === 'toggle' && !setting.default,
									'italic opacity-50': setting.default === '',
								}"
								>{{ defaultLabel(setting) }}</span
							>
						</span>
					</div>

					<Toggle
						v-if="setting.type === 'toggle'"
						:aria-label="setting.title"
						:model-value="configuredSettings.get(setting)"
						class="shrink-0"
						@update:model-value="(value) => configuredSettings.set(setting, value)"
					/>
					<Input
						v-if="setting.type === 'number'"
						type="number"
						clamp
						class="w-28 shrink-0"
						:aria-label="setting.title"
						:model-value="configuredSettings.get(setting)"
						:min="setting.min"
						:max="setting.max"
						:step="setting.step"
						@update:model-value="
							(value) =>
								configuredSettings.set(setting, value === undefined ? undefined : Number(value))
						"
					>
						<template #trailing
							><span class="text-secondary">{{ setting.unit }}</span></template
						>
					</Input>
					<Combobox
						v-if="setting.type === 'enum'"
						:aria-label="setting.title"
						:model-value="configuredSettings.get(setting)"
						:options="
							setting.entries.map((entry) => ({
								value: entry.value,
								label:
									setting.id === general.LinkInfoPlacement.id
										? formatMessage(entry.value === 'above' ? messages.above : messages.below)
										: entry.label,
							}))
						"
						class="w-full sm:!w-1/3"
						@update:model-value="(value) => configuredSettings.set(setting, value)"
					/>
					<div
						v-if="setting.type === 'string'"
						class="flex w-full flex-col items-start gap-2"
						:class="{
							'sm:!w-1/3': setting.id !== general.TechReviewHighlightWords.id,
						}"
					>
						<Textarea
							v-if="setting.id === general.TechReviewHighlightWords.id"
							:aria-label="setting.title"
							:model-value="configuredSettings.get(setting)"
							:rows="5"
							:spellcheck="false"
							resize="vertical"
							wrapper-class="w-full"
							:placeholder="formatMessage(messages.enterWords)"
							@update:model-value="(value) => configuredSettings.set(setting, value ?? '')"
						/>
						<Input
							v-else
							type="text"
							:aria-label="setting.title"
							:model-value="configuredSettings.get(setting) ?? ''"
							@update:model-value="(value) => configuredSettings.set(setting, String(value ?? ''))"
						/>
						<Button
							v-if="setting.id === 'alternative-hostname'"
							type="outlined"
							size="sm"
							class="shrink-0"
							:disabled="configuredSettings.get(setting) === localhostHostname"
							@click="configuredSettings.set(setting, localhostHostname)"
						>
							{{ formatMessage(messages.setHostname, { hostname: localhostHostname }) }}
						</Button>
					</div>
				</div>
			</div>
		</section>
	</div>
</template>

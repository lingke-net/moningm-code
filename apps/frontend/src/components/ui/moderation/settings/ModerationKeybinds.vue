<script setup lang="ts">
import { SearchIcon, TriangleAlertIcon } from '@modrinth/assets'
import { formatKeybind } from '@modrinth/moderation'
import { defineMessages, Input, type MessageDescriptor, useVIntl } from '@modrinth/ui'
import { computed, ref } from 'vue'

import ModerationKeybind from '~/components/ui/moderation/settings/ModerationKeybind.vue'
import ModerationKeybindTransfer from '~/components/ui/moderation/settings/ModerationKeybindTransfer.vue'
import { saveModerationOptions, useModerationKeybinds } from '~/composables/moderation'

defineProps<{
	embedded?: boolean
}>()

const search = ref('')
const keybinds = useModerationKeybinds()
const { formatMessage } = useVIntl()
const messages = defineMessages({
	search: { id: 'moderation.keybinds.zh.search', defaultMessage: '搜索快捷键…' },
	noResults: {
		id: 'moderation.keybinds.zh.no-results',
		defaultMessage: '没有符合搜索条件的快捷键。',
	},
	keybinds: { id: 'moderation.keybinds.zh.title', defaultMessage: '快捷键' },
	navigation: {
		id: 'moderation.keybinds.zh.navigation',
		defaultMessage: '审核导航与面板',
	},
	items: {
		id: 'moderation.keybinds.zh.items',
		defaultMessage: '审核项目与检查项',
	},
	panelToggles: {
		id: 'moderation.keybinds.zh.panel-toggles',
		defaultMessage: '面板切换',
	},
	decisions: {
		id: 'moderation.keybinds.zh.decisions',
		defaultMessage: '审核结果与队列',
	},
	composer: {
		id: 'moderation.keybinds.zh.composer',
		defaultMessage: '讨论串回复与私密备注',
	},
	project: {
		id: 'moderation.keybinds.zh.project',
		defaultMessage: '公开项目页面复制操作',
	},
	global: {
		id: 'moderation.keybinds.zh.global',
		defaultMessage: '切换主机与复制 URL',
	},
	technical: {
		id: 'moderation.keybinds.zh.technical',
		defaultMessage: '技术审核页面',
	},
	conflicts: {
		id: 'moderation.keybinds.zh.conflicts',
		defaultMessage: '与以下操作冲突：{actions}',
	},
	selfConflict: {
		id: 'moderation.keybinds.zh.self-conflict',
		defaultMessage: '此操作的其他快捷键',
	},
	conflictSummary: {
		id: 'moderation.keybinds.zh.conflict-summary',
		defaultMessage:
			'{count} 个操作存在快捷键冲突。这些快捷键在同时可用时可能相互影响。请更改快捷键，或在录入时按 Escape 将其移除。',
	},
	panelItem: {
		id: 'moderation.keybinds.zh.panel-item',
		defaultMessage: '切换面板项目 {number}',
	},
	toggleIcon: {
		id: 'moderation.keybinds.zh.action.toggle-icon',
		defaultMessage: '切换项目图标查看器',
	},
	cycleConversation: {
		id: 'moderation.keybinds.zh.action.cycle-conversation',
		defaultMessage: '在问题、讨论串和重新审核间切换',
	},
	cycleMisc: {
		id: 'moderation.keybinds.zh.action.cycle-misc',
		defaultMessage: '切换其他审核面板',
	},
	newIssue: { id: 'moderation.keybinds.zh.action.new-issue', defaultMessage: '添加问题' },
	toggleLeft: {
		id: 'moderation.keybinds.zh.action.toggle-left',
		defaultMessage: '切换项目信息面板',
	},
	toggleRight: {
		id: 'moderation.keybinds.zh.action.toggle-right',
		defaultMessage: '切换问题和讨论面板',
	},
	back: { id: 'moderation.keybinds.zh.action.back', defaultMessage: '上一个项目' },
	exit: { id: 'moderation.keybinds.zh.action.exit', defaultMessage: '退出项目审核' },
	edit: { id: 'moderation.keybinds.zh.action.edit', defaultMessage: '编辑悬停或聚焦的项目' },
	reReview: { id: 'moderation.keybinds.zh.action.re-review', defaultMessage: '打开重新审核问题' },
	reupload: { id: 'moderation.keybinds.zh.action.reupload', defaultMessage: '打开重新上传检查' },
	rules: { id: 'moderation.keybinds.zh.action.rules', defaultMessage: '打开规则检查' },
	postApproval: {
		id: 'moderation.keybinds.zh.action.post-approval',
		defaultMessage: '打开批准后检查',
	},
	sendReply: { id: 'moderation.keybinds.zh.action.send-reply', defaultMessage: '发送回复' },
	sendNote: { id: 'moderation.keybinds.zh.action.send-note', defaultMessage: '发送私密备注' },
	tabDescription: {
		id: 'moderation.keybinds.zh.action.tab-description',
		defaultMessage: '打开描述标签页',
	},
	tabGallery: { id: 'moderation.keybinds.zh.action.tab-gallery', defaultMessage: '打开图库标签页' },
	tabDisclosures: {
		id: 'moderation.keybinds.zh.action.tab-disclosures',
		defaultMessage: '打开披露信息标签页',
	},
	tabVersions: {
		id: 'moderation.keybinds.zh.action.tab-versions',
		defaultMessage: '打开版本标签页',
	},
	tabPermissions: {
		id: 'moderation.keybinds.zh.action.tab-permissions',
		defaultMessage: '打开权限标签页',
	},
	tabTechReview: {
		id: 'moderation.keybinds.zh.action.tab-tech-review',
		defaultMessage: '打开技术审核标签页',
	},
	tabSlicer: {
		id: 'moderation.keybinds.zh.action.tab-slicer',
		defaultMessage: '打开 Slicer 标签页',
	},
	collapse: {
		id: 'moderation.keybinds.zh.action.collapse',
		defaultMessage: '展开或折叠悬停或聚焦的项目',
	},
	resetProgress: {
		id: 'moderation.keybinds.zh.action.reset-progress',
		defaultMessage: '打开重置问题和消息自定义对话框',
	},
	skipProject: {
		id: 'moderation.keybinds.zh.action.skip-project',
		defaultMessage: '跳过/前往下一个项目',
	},
	copyPermalink: {
		id: 'moderation.keybinds.zh.action.copy-permalink',
		defaultMessage: '复制永久链接',
	},
	copyRelativePermalink: {
		id: 'moderation.keybinds.zh.action.copy-relative-permalink',
		defaultMessage: '复制当前主机上的永久链接',
	},
	copyPagePermalink: {
		id: 'moderation.keybinds.zh.action.copy-page-permalink',
		defaultMessage: '复制包含页面路径的永久链接',
	},
	copyPageRelativePermalink: {
		id: 'moderation.keybinds.zh.action.copy-page-relative-permalink',
		defaultMessage: '复制当前主机上包含页面路径的永久链接',
	},
	copyId: { id: 'moderation.keybinds.zh.action.copy-id', defaultMessage: '复制项目 ID' },
	openAlternativeHost: {
		id: 'moderation.keybinds.zh.action.open-alternative-host',
		defaultMessage: '在备用主机上打开当前页面',
	},
	openProductionStaging: {
		id: 'moderation.keybinds.zh.action.open-production-staging',
		defaultMessage: '在正式或预发布环境中打开当前页面',
	},
	copyOfficialUrl: {
		id: 'moderation.keybinds.zh.action.copy-official-url',
		defaultMessage: '复制官方 URL',
	},
	approve: { id: 'moderation.keybinds.zh.action.approve', defaultMessage: '批准项目' },
	withhold: { id: 'moderation.keybinds.zh.action.withhold', defaultMessage: '暂缓项目' },
	reject: { id: 'moderation.keybinds.zh.action.reject', defaultMessage: '拒绝项目' },
	passFile: {
		id: 'moderation.keybinds.zh.action.pass-file',
		defaultMessage: '通过当前源码文件（剩余追踪，本地）',
	},
	failFile: {
		id: 'moderation.keybinds.zh.action.fail-file',
		defaultMessage: '拒绝当前源码文件（剩余追踪，本地）',
	},
	globalPassFile: {
		id: 'moderation.keybinds.zh.action.global-pass-file',
		defaultMessage: '通过当前源码文件（剩余追踪，全局）',
	},
	globalFailFile: {
		id: 'moderation.keybinds.zh.action.global-fail-file',
		defaultMessage: '拒绝当前源码文件（剩余追踪，全局）',
	},
	find: { id: 'moderation.keybinds.zh.action.find', defaultMessage: '在源码文件中查找' },
	selectAllCode: {
		id: 'moderation.keybinds.zh.action.select-all-code',
		defaultMessage: '选择全部源代码',
	},
	showHighlights: {
		id: 'moderation.keybinds.zh.action.show-highlights',
		defaultMessage: '显示追踪匹配项',
	},
	findClose: {
		id: 'moderation.keybinds.zh.action.find-close',
		defaultMessage: '关闭源码搜索或追踪匹配项',
	},
	findPrevious: {
		id: 'moderation.keybinds.zh.action.find-previous',
		defaultMessage: '上一个源码搜索匹配项',
	},
	findNext: {
		id: 'moderation.keybinds.zh.action.find-next',
		defaultMessage: '下一个源码搜索匹配项',
	},
	matchCase: {
		id: 'moderation.keybinds.zh.action.match-case',
		defaultMessage: '切换源码搜索的大小写敏感',
	},
	wholeWord: {
		id: 'moderation.keybinds.zh.action.whole-word',
		defaultMessage: '切换源码搜索的全词匹配',
	},
	regex: {
		id: 'moderation.keybinds.zh.action.regex',
		defaultMessage: '切换源码搜索的正则表达式',
	},
	previousHighlight: {
		id: 'moderation.keybinds.zh.action.previous-highlight',
		defaultMessage: '上一个追踪匹配项',
	},
	nextHighlight: {
		id: 'moderation.keybinds.zh.action.next-highlight',
		defaultMessage: '下一个追踪匹配项',
	},
	previousFile: {
		id: 'moderation.keybinds.zh.action.previous-file',
		defaultMessage: '压缩包目录中的上一个文件',
	},
	nextFile: {
		id: 'moderation.keybinds.zh.action.next-file',
		defaultMessage: '压缩包目录中的下一个文件',
	},
	previousArchive: {
		id: 'moderation.keybinds.zh.action.previous-archive',
		defaultMessage: '上一个压缩包',
	},
	nextArchive: { id: 'moderation.keybinds.zh.action.next-archive', defaultMessage: '下一个压缩包' },
})
const actionMessages: Record<string, MessageDescriptor> = {
	'review-toggle-icon': messages.toggleIcon,
	'review-cycle-conversation': messages.cycleConversation,
	'review-cycle-misc': messages.cycleMisc,
	'review-new-issue': messages.newIssue,
	'review-toggle-left': messages.toggleLeft,
	'review-toggle-right': messages.toggleRight,
	'review-back': messages.back,
	'review-exit': messages.exit,
	'review-edit': messages.edit,
	'review-re-review': messages.reReview,
	'review-reupload': messages.reupload,
	'review-rules': messages.rules,
	'review-post-approval': messages.postApproval,
	'review-send-reply': messages.sendReply,
	'review-send-note': messages.sendNote,
	'review-tab-description': messages.tabDescription,
	'review-tab-gallery': messages.tabGallery,
	'review-tab-disclosures': messages.tabDisclosures,
	'review-tab-versions': messages.tabVersions,
	'review-tab-permissions': messages.tabPermissions,
	'review-tab-tech-review': messages.tabTechReview,
	'review-tab-slicer': messages.tabSlicer,
	'toggle-collapse': messages.collapse,
	'reset-progress': messages.resetProgress,
	'skip-project': messages.skipProject,
	'copy-permalink': messages.copyPermalink,
	'copy-relative-permalink': messages.copyRelativePermalink,
	'copy-page-permalink': messages.copyPagePermalink,
	'copy-page-relative-permalink': messages.copyPageRelativePermalink,
	'copy-id': messages.copyId,
	'open-official-site': messages.openAlternativeHost,
	'copy-official-site': messages.copyOfficialUrl,
	'approve-project': messages.approve,
	'withhold-project': messages.withhold,
	'reject-project': messages.reject,
	'tech-review-pass-file': messages.passFile,
	'tech-review-fail-file': messages.failFile,
	'tech-review-global-pass-file': messages.globalPassFile,
	'tech-review-global-fail-file': messages.globalFailFile,
	'tech-review-find': messages.find,
	'tech-review-select-all-code': messages.selectAllCode,
	'tech-review-show-highlights': messages.showHighlights,
	'tech-review-find-close': messages.findClose,
	'tech-review-find-previous': messages.findPrevious,
	'tech-review-find-next': messages.findNext,
	'tech-review-find-match-case': messages.matchCase,
	'tech-review-find-whole-word': messages.wholeWord,
	'tech-review-find-regex': messages.regex,
	'tech-review-previous-highlight': messages.previousHighlight,
	'tech-review-next-highlight': messages.nextHighlight,
	'tech-review-previous-file': messages.previousFile,
	'tech-review-next-file': messages.nextFile,
	'tech-review-previous-archive': messages.previousArchive,
	'tech-review-next-archive': messages.nextArchive,
}
function localizedDescription(id: string, description: string) {
	if (id.startsWith('review-panel-toggle-')) {
		return formatMessage(messages.panelItem, { number: id.slice('review-panel-toggle-'.length) })
	}
	if (id === 'open-official-site' && description === 'Open current page on production/staging') {
		return formatMessage(messages.openProductionStaging)
	}
	const message = actionMessages[id]
	if (!message) throw new Error(`Missing Chinese moderation keybind translation: ${id}`)
	return formatMessage(message)
}
const navigationIds = [
	'review-toggle-icon',
	'review-cycle-conversation',
	'review-cycle-misc',
	'review-toggle-left',
	'review-toggle-right',
]
const decisionIds = [
	'approve-project',
	'withhold-project',
	'reject-project',
	'review-back',
	'skip-project',
	'review-exit',
]
const bindings = computed(() => [...keybinds.value])
const groups = computed(() => {
	const categories = [
		{
			id: 'navigation',
			title: messages.navigation,
			bindings: bindings.value.filter(
				([id, binding]) => binding.scope === 'project-review' || navigationIds.includes(id),
			),
		},
		{
			id: 'items',
			title: messages.items,
			bindings: bindings.value.filter(
				([id, binding]) =>
					binding.scope === 'review-actions' &&
					!navigationIds.includes(id) &&
					!decisionIds.includes(id),
			),
		},
		{
			id: 'decisions',
			title: messages.decisions,
			bindings: bindings.value.filter(([id]) => decisionIds.includes(id)),
		},
		{
			id: 'composer',
			title: messages.composer,
			bindings: bindings.value.filter(
				([, binding]) =>
					binding.scope === 'review-composer' || binding.scope === 'review-conversation',
			),
		},
		{
			id: 'project',
			title: messages.project,
			bindings: bindings.value.filter(([, binding]) => binding.scope === 'project'),
		},
		{
			id: 'global',
			title: messages.global,
			bindings: bindings.value.filter(([, binding]) => binding.scope === 'global'),
		},
		{
			id: 'technical',
			title: messages.technical,
			bindings: bindings.value.filter(
				([, binding]) => binding.scope === 'tech-review' || binding.scope === 'tech-review-find',
			),
		},
		{
			id: 'panel-toggles',
			title: messages.panelToggles,
			bindings: bindings.value.filter(([, binding]) => binding.scope === 'review-panel-toggle'),
		},
	]
	return categories.filter((group) => group.bindings.length)
})
const filteredGroups = computed(() => {
	const query = search.value.trim().toLocaleLowerCase()
	return groups.value
		.map((group) => ({
			...group,
			bindings: group.bindings.filter(([id, binding]) =>
				[
					formatMessage(group.title),
					localizedDescription(id, binding.description),
					...binding.keybind.flatMap((definition) => [
						formatKeybind(definition, false),
						formatKeybind(definition, true),
					]),
				].some((text) => text.toLocaleLowerCase().includes(query)),
			),
		}))
		.filter((group) => group.bindings.length)
})
const conflicts = computed(() => keybinds.value.getConflicts())
const conflictLabels = computed(() => {
	const descriptions = new Map(
		bindings.value.map(([id, binding]) => [id, localizedDescription(id, binding.description)]),
	)
	return new Map(
		[...conflicts.value].map(([id, others]) => [
			id,
			[...others]
				.map((otherId) =>
					otherId === id ? formatMessage(messages.selfConflict) : descriptions.get(otherId),
				)
				.join(', '),
		]),
	)
})
</script>

<template>
	<div :class="{ 'universal-card': !embedded }">
		<div class="mb-2.5 flex flex-wrap items-center gap-2">
			<h2 class="m-0 text-2xl">{{ formatMessage(messages.keybinds) }}</h2>
			<ModerationKeybindTransfer />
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
		<p v-if="conflicts.size" class="flex items-start gap-2 text-sm text-orange" role="status">
			<TriangleAlertIcon class="size-5 shrink-0" aria-hidden="true" />
			{{ formatMessage(messages.conflictSummary, { count: conflicts.size }) }}
		</p>
		<section v-for="group in filteredGroups" :key="group.id" class="mt-6">
			<h3 class="mb-4 text-lg font-semibold">
				{{ formatMessage(group.title) }}
			</h3>
			<div class="flex flex-col gap-4">
				<div v-for="[id, keybind] in group.bindings" :key="id" class="min-w-0">
					<ModerationKeybind
						:title="localizedDescription(id, keybind.description)"
						:scope="keybind.scope"
						:conflict-message="
							conflictLabels.has(id)
								? formatMessage(messages.conflicts, { actions: conflictLabels.get(id) })
								: undefined
						"
						:definitions="keybind.keybind"
						:default="keybind.defaultKeybind"
						:on-change="
							(definitions) => {
								keybinds.set(id, definitions)
								saveModerationOptions()
							}
						"
					/>
				</div>
			</div>
		</section>
	</div>
</template>

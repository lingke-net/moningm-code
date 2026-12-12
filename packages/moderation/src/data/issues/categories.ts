import { TagsIcon } from '@modrinth/assets'
import { capitalizeString } from '@modrinth/utils'

import inaccurateMessage from '../messages/checklist/messages/tags/inaccurate.md'
import optimizationMisusedMessage from '../messages/checklist/messages/tags/optimization-misused.md'
import resolutionsMisusedMessage from '../messages/checklist/messages/tags/resolutions-misused.md'
import { issue, panel, section, select, toggle } from './component-builders/builders'
import { issueLocation } from './component-builders/locations'
import { issueTargets } from './component-builders/targets'
import type { ReviewContext } from './component-builders/types'

const resolutionTags = new Set(['8x-', '16x', '32x', '48x', '64x', '128x', '256x', '512x+'])

function automaticallyRemovedTags({ selected }: ReviewContext) {
	const tags = new Set<string>()
	if (selected.toggleIds.includes('categories-optimization-misused')) tags.add('optimization')
	return [...tags]
}

function removedTags(ctx: ReviewContext) {
	return [
		...new Set([
			...ctx.getSelectValues('categories-remove-tags'),
			...automaticallyRemovedTags(ctx),
		]),
	]
}

export const categoriesInaccurateIssue = issue({
	id: 'categories-inaccurate',
	title: '标签不准确',
	category: '标签',
	locations: [issueLocation('tags')],
	actions: (ctx) =>
		removedTags(ctx).length > 0
			? [issueTargets.removeTags(removedTags)]
			: [issueTargets.acknowledge('checkbox')],
	message: (ctx) => {
		const tags = removedTags(ctx)
		return [
			inaccurateMessage,
			ctx.selected.toggleIds.includes('categories-optimization-misused')
				? optimizationMisusedMessage
				: '',
			ctx.selected.toggleIds.includes('categories-resolutions-misused')
				? resolutionsMisusedMessage
				: '',
			tags.length
				? `请从项目中移除以下标签：  \n\n${tags.map((tag) => `- ${capitalizeString(tag)}`).join('\n')}`
				: '',
		]
			.filter((message) => message.trim())
			.join('\n\n')
	},
	suggestedStatus: 'flagged',
})

export const categoriesReviewPanel = panel({
	title: '标签',
	hint: '项目的标签是否准确？',
	icon: TagsIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf0802f96aafc0397a9f6d3',
	shown: ({ projectV3 }) =>
		projectV3.categories.length > 0 || projectV3.additional_categories.length > 0,
}).content(
	toggle({
		issue: categoriesInaccurateIssue,
		label: '不准确',
	}),
	toggle({
		issue: categoriesInaccurateIssue,
		label: '优化',
		id: 'categories-optimization-misused',
		issueCardDisplay: { label: '优化' },
		shown: ({ projectV3 }) =>
			[...projectV3.categories, ...projectV3.additional_categories].includes('optimization'),
	}),
	toggle({
		issue: categoriesInaccurateIssue,
		label: '分辨率',
		id: 'categories-resolutions-misused',
		issueCardDisplay: { label: '分辨率' },
		shown: ({ projectV3 }) =>
			projectV3.project_types.includes('resourcepack') &&
			(projectV3.categories.some((tag) => resolutionTags.has(tag)) ||
				projectV3.additional_categories.some((tag) => resolutionTags.has(tag))),
	}),
	section({
		shown: ({ selected }) =>
			selected.issueIds.includes(categoriesInaccurateIssue.id) ||
			selected.toggleIds.includes('categories-optimization-misused') ||
			selected.toggleIds.includes('categories-resolutions-misused'),
	}).content(
		select({
			issue: categoriesInaccurateIssue,
			id: 'categories-remove-tags',
			label: ({ selected }) =>
				selected.toggleIds.includes('categories-optimization-misused')
					? '移除额外的错误标签'
					: '移除不准确的标签',
			multiple: true,
			options: (ctx) => {
				let opts = [
					...new Set([...ctx.projectV3.categories, ...ctx.projectV3.additional_categories]),
				].map((value) => ({
					value,
					label: value,
				}))

				if (ctx.selected.toggleIds.includes('categories-optimization-misused'))
					opts = opts.filter((opt) => opt.value !== 'optimization')
				return opts
			},
		}),
	),
)

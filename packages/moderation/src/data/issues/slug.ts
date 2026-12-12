import { LinkIcon } from '@modrinth/assets'

import { messageWithOptionalSuggestion } from '../../utils'
import misused from '../messages/checklist/messages/title-slug/slug/misused.md'
import { issue, panel, section, text, toggle } from './component-builders/builders'
import { issueTargets } from './component-builders/targets'

const panelCategory = 'URL 缩写'

export const misusedSlugIssue = issue({
	id: 'slug-misused',
	title: '项目 URL 使用不当',
	category: 'URL 缩写',
	suggestedStatus: 'flagged',
	actions: [
		issueTargets.modifySlug(({ getTextValue }) => {
			const suggestion = getTextValue('correct-slug').toLowerCase()
			return suggestion.trim() ? suggestion : undefined
		}),
	],
	message: ({ getTextValue }) =>
		messageWithOptionalSuggestion(misused, panelCategory, getTextValue('correct-slug')),
})

export const slugReviewPanel = panel({
	title: 'URL 缩写',
	hint: '项目的 URL 是否准确且恰当？',
	icon: LinkIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf0803c9660e90f0fead705',
}).content(
	toggle({
		label: 'URL 缩写使用不当',
		issue: misusedSlugIssue,
	}),
	section({
		shown: ({ selected }) => selected.issueIds.includes(misusedSlugIssue.id),
	}).content(
		text({
			issue: misusedSlugIssue,
			id: 'correct-slug',
			label: '正确的项目 URL',
		}),
	),
)

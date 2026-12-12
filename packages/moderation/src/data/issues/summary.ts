import { AlignLeftIcon } from '@modrinth/assets'

import { messageWithOptionalSuggestion } from '../../utils'
import formatting from '../messages/checklist/messages/summary/formatting.md'
import insufficient from '../messages/checklist/messages/summary/insufficient.md'
import nonEnglish from '../messages/checklist/messages/summary/non-english.md'
import repeatIp from '../messages/checklist/messages/summary/repeat-ip.md'
import { issue, panel, section, textarea, toggle } from './component-builders/builders'
import { issueTargets } from './component-builders/targets'

const panelCategory = '摘要'

export const issueTargetModifySummaryWithOptionalSuggestion = issueTargets.modifySummary(
	({ getTextValue }) => {
		const suggestion = getTextValue('summary-suggestion')
		return suggestion.trim() ? suggestion : undefined
	},
)

export const insufficientSummaryIssue = issue({
	id: 'summary-insufficient',
	title: '摘要不充分',
	category: panelCategory,
	actions: [issueTargetModifySummaryWithOptionalSuggestion],
	suggestedStatus: 'flagged',
	message: ({ getTextValue }) =>
		messageWithOptionalSuggestion(insufficient, panelCategory, getTextValue('summary-suggestion')),
})

export const summaryFormattingIssue = issue({
	id: 'summary-formatting',
	title: '摘要格式无效',
	category: panelCategory,
	actions: [issueTargetModifySummaryWithOptionalSuggestion],
	suggestedStatus: 'flagged',
	message: ({ getTextValue }) =>
		messageWithOptionalSuggestion(formatting, panelCategory, getTextValue('summary-suggestion')),
})

export const nonEnglishSummaryIssue = issue({
	id: 'summary-non-english',
	title: '摘要非英文',
	category: panelCategory,
	actions: [issueTargetModifySummaryWithOptionalSuggestion],
	suggestedStatus: 'flagged',
	message: ({ getTextValue }) =>
		messageWithOptionalSuggestion(nonEnglish, panelCategory, getTextValue('summary-suggestion')),
})

export const summaryRepeatsIpIssue = issue({
	id: 'summary-repeat-ip',
	title: '摘要重复了服务器地址',
	category: panelCategory,
	actions: [issueTargetModifySummaryWithOptionalSuggestion],
	suggestedStatus: 'flagged',
	message: ({ getTextValue }) =>
		messageWithOptionalSuggestion(repeatIp, panelCategory, getTextValue('summary-suggestion')),
})

export const summaryReviewPanel = panel({
	title: panelCategory,
	hint: '项目的摘要是否充分？',
	icon: AlignLeftIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf080bfb5e5c7c6211c693b',
}).content(
	section().content(
		toggle({
			label: '不充分',
			issue: insufficientSummaryIssue,
		}),
		toggle({
			label: '格式',
			issue: summaryFormattingIssue,
		}),
		toggle({
			label: '非英文',
			issue: nonEnglishSummaryIssue,
			shown: (ctx) =>
				!ctx.projectV3.minecraft_java_server ||
				!!ctx.projectV3.minecraft_server?.languages?.includes('en'),
		}),
		toggle({
			label: '重复服务器地址',
			issue: summaryRepeatsIpIssue,
			shown: (ctx) => !!ctx.projectV3.minecraft_server,
		}),
	),
	section({
		shown: ({ selected }) =>
			selected.issueIds.some((id) =>
				[
					insufficientSummaryIssue.id,
					summaryFormattingIssue.id,
					nonEnglishSummaryIssue.id,
					summaryRepeatsIpIssue.id,
				].includes(id),
			),
	}).content(
		textarea({
			id: 'summary-suggestion',
			label: '建议',
			maxlength: 256,
			rows: 3,
		}),
	),
)

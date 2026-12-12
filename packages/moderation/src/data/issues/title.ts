import { BookOpenIcon } from '@modrinth/assets'

import { messageWithOptionalSuggestion } from '../..'
import minecraftBranding from '../messages/checklist/messages/title-slug/title/minecraft-branding.md'
import similarities from '../messages/checklist/messages/title-slug/title/similarities.md'
import forkSimilarities from '../messages/checklist/messages/title-slug/title/similarities/fork.md'
import modpackSimilarities from '../messages/checklist/messages/title-slug/title/similarities/modpack.md'
import uselessInfo from '../messages/checklist/messages/title-slug/title/useless-info.md'
import { issue, panel, section, text, toggle } from './component-builders/builders'
import { issueTargets } from './component-builders/targets'

const panelCategory = '标题'

export const issueTargetModifyTitleWithOptionalSuggestion = issueTargets.modifyTitle(
	({ getTextValue }) => {
		const suggestion = getTextValue('title-suggestion')
		return suggestion.trim() ? suggestion : undefined
	},
)

export const titleUselessInfoIssue = issue({
	id: 'title-useless-info',
	title: '标题含多余信息',
	category: panelCategory,
	actions: [issueTargetModifyTitleWithOptionalSuggestion],
	suggestedStatus: 'flagged',
	message: ({ getTextValue }) =>
		messageWithOptionalSuggestion(uselessInfo, panelCategory, getTextValue('title-suggestion')),
})

export const minecraftTitleIssue = issue({
	id: 'title-minecraft-branding',
	title: '标题含 Minecraft 品牌',
	category: panelCategory,
	actions: [issueTargetModifyTitleWithOptionalSuggestion],
	suggestedStatus: 'flagged',
	message: ({ getTextValue }) =>
		messageWithOptionalSuggestion(
			minecraftBranding,
			panelCategory,
			getTextValue('title-suggestion'),
		),
})

export const titleSimilaritiesIssue = issue({
	id: 'title-similarities',
	title: '项目名称使用不当',
	category: panelCategory,
	actions: [issueTargetModifyTitleWithOptionalSuggestion],
	suggestedStatus: 'flagged',
	message: ({ selected, getTextValue }) => {
		let msg = similarities.trim()

		if (selected.toggleIds.includes('title-similarities-fork')) {
			msg = [msg, forkSimilarities.trim()].join('\n\n')
		}
		if (selected.toggleIds.includes('title-similarities-modpack')) {
			msg = [msg, modpackSimilarities.trim()].join('\n\n')
		}

		return messageWithOptionalSuggestion(msg, panelCategory, getTextValue('title-suggestion'))
	},
})

export const titleReviewPanel = panel({
	title: '标题',
	hint: '项目的名称是否准确且恰当？',
	icon: BookOpenIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf0803c9660e90f0fead705',
}).content(
	section().content(
		toggle({
			label: '包含无用信息',
			issue: titleUselessInfoIssue,
		}),
		toggle({
			label: 'Minecraft 标题',
			issue: minecraftTitleIssue,
		}),
		toggle({
			label: '标题相似',
			issue: titleSimilaritiesIssue,
		}),
	),
	section({
		label: '相似性附加信息',
		shown: (ctx) => ctx.selected.issueIds.includes('title-similarities'),
	}).content(
		toggle({
			label: '分支项目',
			id: 'title-similarities-fork',
			issueCardDisplay: {
				label: '分支项目',
			},
			issue: titleSimilaritiesIssue,
			shown: (ctx) => !ctx.projectV3.minecraft_server,
		}),
		toggle({
			label: '整合包以模组命名',
			id: 'title-similarities-modpack',
			issueCardDisplay: {
				label: '整合包以模组命名',
			},
			issue: titleSimilaritiesIssue,
			shown: (ctx) => ctx.projectV3.project_types.includes('modpack'),
		}),
	),
	section({
		shown: ({ selected }) =>
			selected.issueIds.some((id) =>
				[titleUselessInfoIssue.id, minecraftTitleIssue.id, titleSimilaritiesIssue.id].includes(id),
			),
	}).content(
		text({
			id: 'title-suggestion',
			label: '建议',
		}),
	),
)

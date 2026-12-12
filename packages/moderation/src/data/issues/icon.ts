import { ImageIcon } from '@modrinth/assets'

import flashingIconMessage from '../messages/checklist/messages/icon/flashing.md'
import inappropriateIconMessage from '../messages/checklist/messages/icon/inappropriate.md'
import iconSimilaritiesMessage from '../messages/checklist/messages/icon/similarities.md'
import { issue, panel, toggle } from './component-builders/builders'
import { issueTargets } from './component-builders/targets'
import { rulesAiImagesIssue } from './rules'

export const flashingIconIssue = issue({
	id: 'flashing-icon-issue',
	title: '图标闪烁',
	category: '图标',
	actions: [issueTargets.modifyIcon()],
	suggestedStatus: 'flagged',
	message: flashingIconMessage,
})

export const inappropriateIconIssue = issue({
	id: 'icon-inappropriate',
	title: '图标不当',
	category: '图标',
	actions: [issueTargets.modifyIcon()],
	suggestedStatus: 'flagged',
	message: inappropriateIconMessage,
})

export const iconSimilaritiesIssue = issue({
	id: 'icon-similarities',
	title: '图标相似',
	category: '图标',
	actions: [issueTargets.modifyIcon()],
	suggestedStatus: 'flagged',
	message: iconSimilaritiesMessage,
})

export const iconReviewPanel = panel({
	title: '图标',
	hint: '项目的图标是否恰当？',
	icon: ImageIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e35ee711bf080709084f6269835607f',
}).content(
	toggle({
		issue: rulesAiImagesIssue,
		id: 'icon-ai-images',
		label: 'AI',
		issueCardDisplay: {
			icon: ({ projectV3 }) => projectV3.icon_url ?? undefined,
			group: 'AI 图片',
			label: '图标',
		},
		shown: ({ projectV3 }) => !!projectV3.icon_url,
	}),
	toggle({
		issue: flashingIconIssue,
		id: 'flashing-icon',
		label: '闪烁',
		shown: ({ projectV3 }) => !!projectV3.icon_url,
	}),
	toggle({
		issue: inappropriateIconIssue,
		id: 'inappropriate-icon',
		label: '不当',
		shown: ({ projectV3 }) => !!projectV3.icon_url,
	}),
	toggle({
		issue: iconSimilaritiesIssue,
		id: 'icon-similarities',
		label: '相似',
		shown: ({ projectV3 }) => !!projectV3.icon_url,
	}),
)

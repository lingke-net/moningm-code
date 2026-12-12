import { LibraryIcon } from '@modrinth/assets'

import clarity from '../messages/checklist/messages/description/clarity.md'
import headersAsBody from '../messages/checklist/messages/description/headers-as-body.md'
import imageOnly from '../messages/checklist/messages/description/image-only.md'
import insufficientPacks from '../messages/checklist/messages/description/insufficient/default/packs.md'
import insufficientProjects from '../messages/checklist/messages/description/insufficient/default/projects.md'
import insufficientServers from '../messages/checklist/messages/description/insufficient/default/servers.md'
import insufficientHeader from '../messages/checklist/messages/description/insufficient/header.md'
import fork from '../messages/checklist/messages/description/insufficient/piece/fork.md'
import spoilerGuide from '../messages/checklist/messages/description/insufficient/piece/spoiler-guide.md'
import spoilers from '../messages/checklist/messages/description/insufficient/piece/spoilers.md'
import unfinished from '../messages/checklist/messages/description/insufficient/piece/unfinished.md'
import nonEnglish from '../messages/checklist/messages/description/non-english.md'
import nonEnglishServer from '../messages/checklist/messages/description/non-english-server.md'
import nonStandardText from '../messages/checklist/messages/description/non-standard-text.md'
import { issue, markdown, panel, section, toggle } from './component-builders/builders'
import { issueTargets } from './component-builders/targets'
import { rulesAiImagesIssue } from './rules'

export const insufficientDescriptionIssue = issue({
	id: 'description-insufficient',
	title: '描述不充分',
	category: '描述',
	actions: [issueTargets.modifyDescription()],
	suggestedStatus: 'flagged',
	message: ({ projectV3, selected, getMarkdownValue }) => {
		const { toggleIds } = selected
		const parts: string[] = []

		if (toggleIds.includes('description-custom')) {
			const custom = getMarkdownValue('description-explainer').trim()
			if (custom) parts.push(custom)
		}
		if (toggleIds.includes('description-fork')) parts.push(fork.trim())
		if (toggleIds.includes('description-unfinished')) parts.push(unfinished.trim())
		if (toggleIds.includes('description-spoilers')) parts.push(spoilers.trim())

		if (!parts.length) {
			if (projectV3.minecraft_java_server) {
				parts.push(insufficientServers.trim())
			} else if (projectV3.project_types.includes('modpack')) {
				parts.push(insufficientPacks.trim())
			} else {
				parts.push(insufficientProjects.trim())
			}
		}

		if (toggleIds.includes('description-spoilers')) parts.push(spoilerGuide.trim())

		return [insufficientHeader.trim(), ...parts].join('\n\n')
	},
})

export const nonEnglishDescriptionIssue = issue({
	id: 'description-non-english',
	title: '描述非英文',
	category: '描述',
	actions: [issueTargets.modifyDescription()],
	suggestedStatus: 'flagged',
	message: ({ projectV3 }) => (projectV3.minecraft_java_server ? nonEnglishServer : nonEnglish),
})

export const descriptionHeadersAsBodyIssue = issue({
	id: 'description-headers-as-body',
	title: '将标题用作正文',
	category: '描述',
	actions: [issueTargets.modifyDescription()],
	suggestedStatus: 'flagged',
	message: headersAsBody,
})

export const imageOnlyDescriptionIssue = issue({
	id: 'description-image-only',
	title: '仅含图片的描述',
	category: '描述',
	actions: [issueTargets.modifyDescription()],
	suggestedStatus: 'flagged',
	message: imageOnly,
})

export const nonStandardDescriptionTextIssue = issue({
	id: 'description-non-standard-text',
	title: '描述含非标准字符',
	category: '描述',
	actions: [issueTargets.modifyDescription()],
	suggestedStatus: 'flagged',
	message: nonStandardText,
})

export const unclearDescriptionIssue = issue({
	id: 'description-clarity',
	title: '描述含糊或具有误导性',
	category: '描述',
	actions: [issueTargets.modifyDescription()],
	suggestedStatus: 'rejected',
	message: clarity,
})

export const descriptionReviewPanel = panel({
	title: '描述',
	hint: '描述是否充分、准确且便于无障碍阅读？',
	icon: LibraryIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf080508042e70089dd787e',
}).content(
	toggle({
		label: '不充分',
		issue: insufficientDescriptionIssue,
	}),
	toggle({
		label: '非英文',
		issue: nonEnglishDescriptionIssue,
		shown: ({ projectV3 }) =>
			!projectV3.minecraft_java_server || !!projectV3.minecraft_server?.languages?.includes('en'),
	}),
	toggle({
		label: '标题用作正文',
		issue: descriptionHeadersAsBodyIssue,
	}),
	toggle({
		label: '仅图片',
		issue: imageOnlyDescriptionIssue,
	}),
	toggle({
		label: '非标准文本',
		issue: nonStandardDescriptionTextIssue,
	}),
	toggle({
		label: '含糊 / 误导',
		issue: unclearDescriptionIssue,
	}),
	toggle({
		label: 'AI 图片',
		issue: rulesAiImagesIssue,
		id: 'description-ai-images',
		issueCardDisplay: {
			group: 'AI 图片',
			label: '描述',
		},
	}),
	section({
		label: '为什么描述不充分？',
		shown: ({ selected }) => selected.issueIds.includes(insufficientDescriptionIssue.id),
	}).content(
		toggle({
			label: '自定义',
			id: 'description-custom',
			issueCardDisplay: { label: '自定义' },
			issue: insufficientDescriptionIssue,
		}),
		toggle({
			label: '分支',
			id: 'description-fork',
			issueCardDisplay: { label: '分支' },
			issue: insufficientDescriptionIssue,
		}),
		toggle({
			label: '未完成',
			id: 'description-unfinished',
			issueCardDisplay: { label: '未完成' },
			issue: insufficientDescriptionIssue,
		}),
		toggle({
			label: '剧透',
			id: 'description-spoilers',
			issueCardDisplay: { label: '剧透' },
			issue: insufficientDescriptionIssue,
		}),
	),
	section({
		shown: ({ selected }) =>
			selected.issueIds.includes(insufficientDescriptionIssue.id) &&
			selected.toggleIds.includes('description-custom'),
	}).content(
		markdown({
			label: '作者可以如何改进描述？',
			issue: insufficientDescriptionIssue,
			id: 'description-explainer',
			required: true,
		}),
	),
)

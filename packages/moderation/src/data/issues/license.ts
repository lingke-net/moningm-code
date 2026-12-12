import { BookTextIcon } from '@modrinth/assets'

import { promptSourceRequired } from '../../utils'
import invalidLinkMessage from '../messages/checklist/messages/license/invalid-link.md'
import invalidLinkCustomLicenseMessage from '../messages/checklist/messages/license/invalid-link/custom-license.md'
import noSourceMessage from '../messages/checklist/messages/license/no-source.md'
import noSourceForkMessage from '../messages/checklist/messages/license/no-source-fork.md'
import { issue, panel, section, toggle } from './component-builders/builders'
import { issueLocation } from './component-builders/locations'
import { issueTargets } from './component-builders/targets'

export const licenseInvalidLinkIssue = issue({
	id: 'license-invalid-link',
	title: '许可证链接无效',
	category: '许可证',
	actions: [issueTargets.modifyLicense()],
	message: ({ selected }) =>
		[
			invalidLinkMessage,
			selected.toggleIds.includes('license-custom-license') ? invalidLinkCustomLicenseMessage : '',
		].join('\n'),
	suggestedStatus: 'flagged',
})

export const licenseNoSourceIssue = issue({
	id: 'license-no-source',
	locations: [issueLocation('links'), issueLocation('versions'), issueLocation('license')],
	title: '缺少源代码',
	category: '许可证',
	message: ({ selected }) =>
		selected.toggleIds.includes('license-fork') ? noSourceForkMessage : noSourceMessage,
	suggestedStatus: 'rejected',
})

export const sourceRequiredToggle = toggle({
	issue: licenseNoSourceIssue,
	label: '无源代码',
	shown: (ctx) =>
		!ctx.projectV3.minecraft_server &&
		promptSourceRequired(ctx.projectV3.license.id, ctx.projectV3.project_types),
})

export const sourceRequiredExtrasSection = section({
	label: '源代码要求的其他原因？',
	shown: (ctx) => ctx.selected.issueIds.includes(licenseNoSourceIssue.id),
}).content(
	toggle({
		shown: (ctx) => !ctx.projectV3.minecraft_server,
		issue: licenseNoSourceIssue,
		label: '无源代码：分支',
		id: 'license-fork',
		issueCardDisplay: {
			label: '无源代码：分支',
		},
	}),
)

export const licenseReviewPanel = panel({
	title: '许可证',
	hint: '该许可证和链接是否有效？',
	icon: BookTextIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf080f8805df7d012a8f770',
}).content(
	toggle({
		issue: licenseInvalidLinkIssue,
		label: '链接无效',
		shown: (ctx) => !ctx.projectV3.minecraft_server && !!ctx.projectV3.license.url,
	}),
	toggle({
		shown: (ctx) =>
			!ctx.projectV3.minecraft_server &&
			ctx.selected.issueIds.includes(licenseInvalidLinkIssue.id) &&
			!!ctx.projectV3.license.url,
		issue: licenseInvalidLinkIssue,
		label: '链接无效：自定义许可证',
		id: 'license-custom-license',
		issueCardDisplay: {
			label: '链接无效：自定义许可证',
		},
	}),
	sourceRequiredToggle,
	sourceRequiredExtrasSection,
)

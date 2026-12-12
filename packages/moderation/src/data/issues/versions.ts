import { VersionIcon } from '@modrinth/assets'

import dependenciesMessage from '../messages/checklist/messages/metadata/dependencies.md'
import alternateVersionsAdditionalMessage from '../messages/checklist/messages/versions/alternate-versions/additional.md'
import alternateVersionsMonoMessage from '../messages/checklist/messages/versions/alternate-versions/mono.md'
import alternateVersionsPrimaryMessage from '../messages/checklist/messages/versions/alternate-versions/primary.md'
import alternateVersionsServerMessage from '../messages/checklist/messages/versions/alternate-versions/server.md'
import alternateVersionsServerAdditionalMessage from '../messages/checklist/messages/versions/alternate-versions/server-additional.md'
import alternateVersionsZipMessage from '../messages/checklist/messages/versions/alternate-versions/zip.md'
import incorrectAdditionalFilesMessage from '../messages/checklist/messages/versions/incorrect-additional-files.md'
import incorrectProjectTypeDatapackMessage from '../messages/checklist/messages/versions/incorrect-project-type/datapack.md'
import incorrectProjectTypeModpackMessage from '../messages/checklist/messages/versions/incorrect-project-type/modpack.md'
import incorrectProjectTypeResourcepackMessage from '../messages/checklist/messages/versions/incorrect-project-type/resourcepack.md'
import redistLibsMessage from '../messages/checklist/messages/versions/redist-libs.md'
import unsupportedMessage from '../messages/checklist/messages/versions/unsupported.md'
import vanillaAssetsMessage from '../messages/checklist/messages/versions/vanilla-assets.md'
import { issue, panel, section, select, text, toggle } from './component-builders/builders'
import { issueLocation } from './component-builders/locations'
import { sourceRequiredExtrasSection, sourceRequiredToggle } from './license'

export const versionsIncorrectAdditionalFilesIssue = issue({
	id: 'versions-incorrect-additional-files',
	title: '附加文件不正确',
	category: '版本',
	locations: [issueLocation('versions')],
	message: incorrectAdditionalFilesMessage,
	suggestedStatus: 'flagged',
})

export const versionsVanillaAssetsIssue = issue({
	id: 'versions-vanilla-assets',
	title: '原版资源文件',
	category: '版本',
	locations: [issueLocation('versions')],
	message: vanillaAssetsMessage,
	suggestedStatus: 'rejected',
})

export const versionsRedistLibsIssue = issue({
	id: 'versions-redist-libs',
	title: '重新分发的库',
	category: '版本',
	locations: [issueLocation('versions')],
	message: redistLibsMessage,
	suggestedStatus: 'rejected',
})

const incorrectProjectTypeMessages: Record<string, string> = {
	modpack: incorrectProjectTypeModpackMessage,
	resourcepack: incorrectProjectTypeResourcepackMessage,
	datapack: incorrectProjectTypeDatapackMessage,
}

export const versionsIncorrectProjectTypeIssue = issue({
	id: 'versions-incorrect-project-type',
	title: '项目类型不正确',
	category: '版本',
	locations: [issueLocation('versions')],
	message: ({ getSelectValue }) =>
		incorrectProjectTypeMessages[getSelectValue('versions-type')] ?? '',
	suggestedStatus: 'rejected',
})

const alternateVersionsMessages: Record<string, string> = {
	primary: alternateVersionsPrimaryMessage,
	additional: alternateVersionsAdditionalMessage,
	mono: alternateVersionsMonoMessage,
	server: alternateVersionsServerMessage,
	'server-additional': alternateVersionsServerAdditionalMessage,
	zip: alternateVersionsZipMessage,
}

export const versionsAlternateVersionsIssue = issue({
	id: 'versions-alternate-versions',
	title: '替代版本',
	category: '版本',
	locations: [issueLocation('versions')],
	message: ({ getSelectValue }) =>
		alternateVersionsMessages[getSelectValue('versions-distribution')] ?? '',
	suggestedStatus: 'rejected',
})

export const versionsUnsupportedIssue = issue({
	id: 'versions-unsupported',
	title: '不受支持的版本',
	category: '版本',
	locations: [issueLocation('versions')],
	message: ({ getTextValue }) =>
		unsupportedMessage.replaceAll('%INVALID_TYPE%', () => getTextValue('versions-invalid-type')),
	suggestedStatus: 'rejected',
})

export const metadataDependenciesIssue = issue({
	id: 'metadata-dependencies',
	title: '依赖不正确',
	category: '元数据',
	locations: [issueLocation('versions')],
	message: dependenciesMessage,
	suggestedStatus: 'flagged',
})

export const versionsReviewPanel = panel({
	title: '版本',
	hint: '项目的文件是否正确？',
	icon: VersionIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e25ee711bf0804bad38e9055951ff31',
	shown: (ctx) => !ctx.projectV3.minecraft_server,
}).content(
	toggle({
		issue: versionsIncorrectAdditionalFilesIssue,
		label: '附加文件不正确',
		shown: ({ versionsV3 }) => versionsV3?.some((version) => version.files.length > 1),
	}),
	toggle({
		issue: versionsVanillaAssetsIssue,
		label: '原版资源',
		shown: ({ projectV3 }) => projectV3.project_types.includes('resourcepack'),
	}),
	toggle({
		issue: versionsRedistLibsIssue,
		label: '打包的库',
		shown: ({ projectV3 }) =>
			projectV3.project_types.includes('mod') || projectV3.project_types.includes('plugin'),
	}),
	toggle({
		issue: versionsIncorrectProjectTypeIssue,
		label: '项目类型不正确',
	}),
	toggle({
		issue: versionsAlternateVersionsIssue,
		label: '替代版本',
		shown: ({ projectV3, versionsV3 }) =>
			versionsV3.length > 1 ||
			versionsV3?.some((version) => version.files.length > 1) ||
			projectV3.project_types.includes('resourcepack') ||
			projectV3.loaders.includes('datapack'),
	}),
	toggle({
		issue: versionsUnsupportedIssue,
		label: '不受支持',
	}),
	toggle({
		issue: metadataDependenciesIssue,
		label: '依赖',
	}),
	sourceRequiredToggle,
	sourceRequiredExtrasSection,
	section({
		shown: (ctx) => ctx.selected.issueIds.includes(versionsIncorrectProjectTypeIssue.id),
	}).content(
		select({
			issue: versionsIncorrectProjectTypeIssue,
			id: 'versions-type',
			label: '正确的项目类型',
			required: true,
			placeholder: '未知',
			options: [
				{ value: 'modpack', label: '整合包' },
				{ value: 'resourcepack', label: '资源包' },
				{ value: 'datapack', label: '数据包' },
			],
		}),
	),
	section({
		shown: (ctx) => ctx.selected.issueIds.includes(versionsAlternateVersionsIssue.id),
	}).content(
		select({
			issue: versionsAlternateVersionsIssue,
			id: 'versions-distribution',
			label: '分发类型',
			required: true,
			placeholder: '未知',
			options: [
				{
					value: 'primary',
					label: '主文件',
					shown: ({ versionsV3 }) => versionsV3.length > 1,
				},
				{
					value: 'additional',
					label: '附加文件',
					shown: ({ versionsV3 }) => versionsV3?.some((version) => version.files.length > 1),
				},
				{
					value: 'mono',
					label: '单文件',
					shown: ({ projectV3 }) =>
						projectV3.project_types.includes('resourcepack') ||
						projectV3.loaders.includes('datapack'),
				},
				{
					value: 'server',
					label: '服务器文件（主文件）',
					shown: ({ projectV3, versionsV3 }) =>
						projectV3.project_types.includes('modpack') && versionsV3.length > 1,
				},
				{
					value: 'server-additional',
					label: '服务器文件（附加文件）',
					shown: ({ projectV3, versionsV3 }) =>
						projectV3.project_types.includes('modpack') &&
						versionsV3?.some((version) => version.files.length > 1),
				},
				{
					value: 'zip',
					label: 'mods.zip',
					shown: ({ projectV3, versionsV3 }) =>
						projectV3.project_types.includes('modpack') &&
						versionsV3?.some((version) => version.files.length > 1),
				},
			],
		}),
	),

	section({
		shown: (ctx) => ctx.selected.issueIds.includes(versionsUnsupportedIssue.id),
	}).content(
		text({
			issue: versionsUnsupportedIssue,
			id: 'versions-invalid-type',
			label: '不受支持的类型',
			required: true,
		}),
	),
)

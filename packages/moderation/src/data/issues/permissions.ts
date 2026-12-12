import { SignatureIcon } from '@modrinth/assets'

import excessiveOverridesMessage from '../messages/checklist/messages/permissions/excessive-externals.md'
import invalidPermissionsMessage from '../messages/checklist/messages/permissions/invalid-permissions.md'
import missingPermissionsMessage from '../messages/checklist/messages/permissions/missing-permissions.md'
import nonCommercialExternalContentMessage from '../messages/checklist/messages/permissions/non-commercial-external-content.md'
import prohibitedExternalContentMessage from '../messages/checklist/messages/permissions/prohibited-external-content.md'
import { issue, panel, toggle } from './component-builders/builders'
import { issueLocation } from './component-builders/locations'

export const permissionsInvalidPermissionsIssue = issue({
	id: 'permissions-invalid-permissions',
	locations: [issueLocation('permissions')],
	title: '权限无效',
	category: '权限',
	message: invalidPermissionsMessage,
	suggestedStatus: 'rejected',
})

export const permissionsProhibitedExternalContentIssue = issue({
	id: 'permissions-prohibited-external-content',
	locations: [issueLocation('permissions')],
	title: '外部内容违规',
	category: '权限',
	message: prohibitedExternalContentMessage,
	suggestedStatus: 'rejected',
})

export const permissionsMissingPermissionsIssue = issue({
	id: 'permissions-missing-permissions',
	locations: [issueLocation('permissions')],
	title: '缺少权限',
	category: '权限',
	message: missingPermissionsMessage,
	suggestedStatus: 'rejected',
})

export const permissionsNonCommercialExternalContentIssue = issue({
	id: 'permissions-non-commercial-external-content',
	locations: [issueLocation('permissions')],
	title: '外部内容非商业性',
	category: '权限',
	message: nonCommercialExternalContentMessage,
	suggestedStatus: 'rejected',
})

export const permissionsExcessiveOverridesIssue = issue({
	id: 'permissions-excessive-overrides',
	locations: [issueLocation('permissions')],
	title: '覆盖项过多',
	category: '权限',
	message: excessiveOverridesMessage,
	suggestedStatus: 'rejected',
})

export const permissionsReviewPanel = panel({
	title: '整合包权限',
	hint: '项目的外部内容是否存在问题？',
	icon: SignatureIcon,
	guidanceUrl: 'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892',
	shown: ({ projectV3 }) =>
		projectV3.project_types.includes('modpack') && !projectV3.minecraft_server,
}).content(
	toggle({
		issue: permissionsInvalidPermissionsIssue,
		label: '权限无效',
		shown: ({ permissions }) => permissions.loaded && permissions.unresolvedCount > 0,
	}),
	toggle({
		issue: permissionsProhibitedExternalContentIssue,
		label: '违规外部内容',
		shown: ({ permissions }) => permissions.loaded && permissions.unresolvedCount > 0,
	}),
	toggle({
		issue: permissionsMissingPermissionsIssue,
		label: '缺少权限',
		shown: ({ permissions }) => permissions.loaded && permissions.unresolvedCount > 0,
	}),
	toggle({
		issue: permissionsNonCommercialExternalContentIssue,
		label: '非商业外部内容',
		shown: ({ projectV3 }) => projectV3.monetization_status === 'monetized',
	}),
	toggle({
		issue: permissionsExcessiveOverridesIssue,
		label: '覆盖项过多',
	}),
)

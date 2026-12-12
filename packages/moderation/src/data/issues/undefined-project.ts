import { XIcon } from '@modrinth/assets'

import noVersionsMessage from '../messages/checklist/messages/undefined-project/no-versions.md'
import { issue, panel, toggle } from './component-builders/builders'

export const undefinedProjectNoVersionsIssue = issue({
	id: 'undefined-project-no-versions',
	title: '项目无版本',
	category: '项目整体',
	message: noVersionsMessage,
	suggestedStatus: 'rejected',
})

export const undefinedProjectReviewPanel = panel({
	title: '未定义项目',
	hint: '此项目未定义！',
	icon: XIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#3475ee711bf080018bf3d822a2f51a35',
	shown: ({ projectV3 }) => !projectV3.minecraft_server && projectV3.versions.length === 0,
}).content(
	toggle({
		issue: undefinedProjectNoVersionsIssue,
		label: '无版本',
	}),
)

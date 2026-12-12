<template>
	<div class="page">
		<div class="flex flex-col gap-2">
			<RadialHeader class="top-box mb-2 flex flex-col items-center justify-center" color="orange">
				<ScaleIcon class="h-12 w-12 text-brand-orange" />
				<h1 class="m-3 gap-2 text-3xl font-extrabold">
					{{
						prefilled && itemName
							? existingReport
								? formatMessage(messages.alreadyReportedItem, { title: itemName })
								: formatMessage(messages.reportItem, { title: itemName })
							: formatMessage(messages.reportContent)
					}}
				</h1>
			</RadialHeader>
			<div
				v-if="prefilled && itemName && existingReport"
				class="mx-auto flex max-w-[35rem] flex-col items-center gap-4 text-center"
			>
				{{
					formatMessage(messages.alreadyReportedDescription, {
						item: formatReportItemType(formatMessage, reportItem),
					})
				}}
				<div class="flex gap-2">
					<ButtonLink v-if="itemLink" :to="itemLink">
						<LeftArrowIcon />
						{{
							formatMessage(messages.backToItem, {
								item: formatReportItemType(formatMessage, reportItem),
							})
						}}
					</ButtonLink>
					<ButtonLink type="colored" color="brand" :to="`/dashboard/report/${existingReport.id}`">
						{{ formatMessage(messages.goToReport) }} <RightArrowIcon />
					</ButtonLink>
				</div>
			</div>
			<template v-else>
				<div class="mb-3 grid grid-cols-1 gap-4 px-6 md:grid-cols-2">
					<div class="flex flex-col gap-2">
						<h2 class="m-0 text-lg font-extrabold">
							{{ formatMessage(messages.pleaseReport) }}
						</h2>
						<div class="text-md flex items-center gap-2 font-semibold text-contrast">
							<CheckCircleIcon class="h-8 w-8 shrink-0 text-brand-green" />
							<div class="flex flex-col">
								<span>
									<IntlFormatted :message-id="messages.violation">
										<template #rules-link="{ children }">
											<nuxt-link class="text-link" :to="`/legal/rules`">
												<component :is="() => children" />
											</nuxt-link>
										</template>
										<template #terms-link="{ children }">
											<nuxt-link class="text-link" :to="`/legal/terms`">
												<component :is="() => children" />
											</nuxt-link>
										</template>
									</IntlFormatted>
								</span>
								<span class="text-sm font-medium text-secondary">
									{{ formatMessage(messages.violationDescription) }}
								</span>
							</div>
						</div>
					</div>
					<div class="flex flex-col gap-2">
						<h2 class="m-0 text-lg font-extrabold">
							{{ formatMessage(messages.formNotFor) }}
						</h2>
						<div class="text-md flex items-center gap-2 font-semibold text-contrast">
							<XCircleIcon class="h-8 w-8 shrink-0 text-brand-red" />

							<div class="flex flex-col">
								<span>{{ formatMessage(messages.bugReports) }}</span>
								<span v-if="itemIssueTracker" class="text-sm font-medium text-secondary">
									<IntlFormatted :message-id="messages.bugReportsDescription">
										<template #issues-link="{ children }">
											<a class="text-link" :href="itemIssueTracker" target="_blank">
												<component :is="() => children" />
												<ExternalIcon aria-hidden="true" class="mb-1 ml-1 h-2.5 w-2.5" />
											</a>
										</template>
									</IntlFormatted>
								</span>
							</div>
						</div>
						<div class="text-md flex items-center gap-2 font-semibold text-contrast">
							<XCircleIcon class="h-8 w-8 shrink-0 text-brand-red" />
							<div class="flex flex-col">
								<span>{{ formatMessage(messages.dmcaTakedown) }}</span>
								<span class="text-sm font-medium text-secondary">
									<IntlFormatted :message-id="messages.dmcaTakedownDescription">
										<template #policy-link="{ children }">
											<nuxt-link class="text-link" :to="`/legal/copyright`">
												<component :is="() => children" />
											</nuxt-link>
										</template>
									</IntlFormatted>
								</span>
							</div>
						</div>
					</div>
				</div>
				<div class="card-shadow flex flex-col gap-4 rounded-xl bg-bg-raised p-6">
					<template v-if="!prefilled || !currentItemValid">
						<div class="flex flex-col gap-2">
							<span class="text-lg font-semibold text-contrast">
								{{ formatMessage(messages.whatContentType) }}
							</span>
							<RadioButtons v-slot="{ item }" v-model="reportItem" :items="reportItems">
								{{ capitalizeString(item) }}
							</RadioButtons>
						</div>
						<div class="flex flex-col gap-2" :class="{ hidden: !reportItem }">
							<span class="text-lg font-semibold text-contrast">
								{{
									formatMessage(messages.whatContentId, {
										item: formatReportItemType(formatMessage, reportItem),
									})
								}}
							</span>
							<div class="flex gap-4">
								<Input
									id="report-item-id"
									v-model="reportItemID"
									placeholder="ex: Dc7EYhxG"
									autocomplete="off"
									:disabled="reportItem === ''"
									wrapper-class="w-40"
								/>
								<div v-if="checkingId || checkedId" class="flex items-center gap-1">
									<template v-if="checkingId">
										<SpinnerIcon class="animate-spin" />
										{{
											formatMessage(messages.checking, {
												item: formatReportItemType(formatMessage, reportItem),
											})
										}}
									</template>
									<template v-else-if="checkedId && itemName">
										<AutoLink
											:to="itemLink"
											target="_blank"
											class="flex items-center gap-1 font-semibold text-contrast hover:underline"
										>
											<Avatar
												v-if="typeof itemIcon === 'string' || !itemIcon"
												:src="itemIcon ?? null"
												:alt="itemName"
												size="24px"
												:circle="reportItem === 'user'"
											/>
											<component :is="itemIcon" v-else-if="itemIcon" />
											<span>{{ itemName }}</span>
										</AutoLink>
										<CheckIcon class="text-brand-green" />
									</template>
									<span v-else-if="checkedId" class="contents text-brand-red">
										<IssuesIcon />
										{{
											formatMessage(messages.couldNotFind, {
												item: formatReportItemType(formatMessage, reportItem),
											})
										}}
									</span>
								</div>
							</div>
						</div>
					</template>
					<template v-if="existingReport">
						{{
							formatMessage(messages.alreadyReportedDescription, {
								item: formatReportItemType(formatMessage, reportItem),
							})
						}}
						<ButtonLink
							type="colored"
							color="brand"
							:to="`/dashboard/report/${existingReport.id}`"
							class="w-fit"
						>
							{{ formatMessage(messages.goToReport) }} <RightArrowIcon />
						</ButtonLink>
					</template>
					<template v-else>
						<div class="flex flex-col gap-2" :class="{ hidden: !reportItemID }">
							<span class="text-lg font-semibold text-contrast">
								{{
									formatMessage(messages.whatReportReason, {
										item: formatReportItemType(formatMessage, reportItem),
									})
								}}
							</span>
							<RadioButtons v-slot="{ item }" v-model="reportType" :items="reportTypes">
								{{ formatReportType(formatMessage, item) }}
							</RadioButtons>
						</div>
						<div
							v-if="warnings[reportType]"
							class="flex gap-2 rounded-xl border-2 border-solid border-brand-orange bg-highlight-orange p-4 text-contrast"
						>
							<IssuesIcon class="h-5 w-5 shrink-0 text-orange" />
							<div class="flex flex-col gap-2">
								<p
									v-for="(warning, index) in warnings[reportType]"
									:key="`warning-${reportType}-${index}`"
									class="m-0 leading-tight"
								>
									<IntlFormatted :message-id="warning">
										<template #copyright-policy-link="{ children }">
											<nuxt-link class="text-link" :to="`/legal/copyright`">
												<component :is="() => children" />
											</nuxt-link>
										</template>
									</IntlFormatted>
								</p>
							</div>
						</div>
						<div :class="{ hidden: !reportType }">
							<span class="text-lg font-semibold text-contrast">
								{{ formatMessage(messages.reportBodyTitle) }}
							</span>
							<p class="m-0 leading-tight text-secondary">
								{{ formatMessage(messages.reportBodyDescription) }}
							</p>
						</div>
						<div :class="{ hidden: !reportType }">
							<MarkdownEditor
								v-model="reportBody"
								placeholder=""
								:disabled="disableReporting"
								:on-image-upload="onImageUpload"
							/>
						</div>
						<div :class="{ hidden: !reportType }">
							<Button
								id="submit-button"
								type="colored"
								color="brand"
								:disabled="submitLoading || !canSubmit || disableReporting"
								@click="submitReport"
							>
								<SendIcon aria-hidden="true" />
								{{ formatMessage(messages.submitReport) }}
							</Button>
						</div>
					</template>
				</div>
			</template>
		</div>
	</div>
</template>

<script setup lang="ts">
import {
	CheckCircleIcon,
	CheckIcon,
	ExternalIcon,
	IssuesIcon,
	LeftArrowIcon,
	RightArrowIcon,
	ScaleIcon,
	SendIcon,
	SpinnerIcon,
	VersionIcon,
	XCircleIcon,
} from '@modrinth/assets'
import { Button, ButtonLink } from '@modrinth/ui'
import {
	AutoLink,
	Avatar,
	commonMessages,
	defineMessage,
	defineMessages,
	formatReportItemType,
	formatReportType,
	injectNotificationManager,
	Input,
	IntlFormatted,
	MarkdownEditor,
	type MessageDescriptor,
	RadialHeader,
	RadioButtons,
	useVIntl,
} from '@modrinth/ui'
import type { Project, Report, User, Version } from '@modrinth/utils'
import { useDebounceFn } from '@vueuse/core'

import { useImageUpload } from '~/composables/image-upload.ts'

definePageMeta({
	middleware: 'auth',
})

const { addNotification } = injectNotificationManager()

const tags = useGeneratedState()
const route = useNativeRoute()

const auth = await useAuth()
const { formatMessage } = useVIntl()

const accessQuery = (id: string): string => {
	return route.query?.[id]?.toString() || ''
}

const submitLoading = ref<boolean>(false)

const uploadedImageIDs = ref<string[]>([])

const reportBody = ref<string>(accessQuery('body'))
const reportItem = ref<string>(accessQuery('item'))
const reportItemID = ref<string>(accessQuery('itemID'))
const reportType = ref<string>('')

const prefilled = ref<boolean>(!!reportItem.value && !!reportItemID.value)
const checkedId = ref<boolean>(false)
const checkingId = ref<boolean>(false)

const currentProject = ref<Project | null>(null)
const currentVersion = ref<Version | null>(null)
const currentUser = ref<User | null>(null)

const itemIcon = ref<string | Component | undefined>()
const itemName = ref<string | undefined>()
const itemLink = ref<string | undefined>()
const itemId = ref<string | undefined>()
const itemIssueTracker = ref<string | undefined>()

const reports = ref<Report[]>([])
const existingReport = computed(() =>
	reports.value.find(
		(x) =>
			(x.item_id === reportItemID.value || x.item_id === itemId.value) &&
			x.item_type === reportItem.value,
	),
)

await fetchItem()
await fetchExistingReports()

const currentItemValid = computed(
	() => !!currentProject.value || !!currentVersion.value || !!currentUser.value,
)

async function fetchExistingReports() {
	reports.value = ((await useBaseFetch('report?count=1000')) as Report[]).filter(
		(x) => x.reporter === auth.value.user?.id,
	)
}

const fetchItemDebounced = useDebounceFn(fetchItem, 500)

watch([reportItem, reportItemID], ([type, id], [prevType]) => {
	prefilled.value = false
	if (!id.trim() || type !== prevType) {
		fetchItem()
	} else {
		fetchItemDebounced()
	}
})

async function fetchItem() {
	const type = reportItem.value
	const id = reportItemID.value.trim()

	currentProject.value = null
	currentVersion.value = null
	currentUser.value = null
	itemIcon.value = undefined
	itemName.value = undefined
	itemLink.value = undefined
	itemId.value = undefined
	itemIssueTracker.value = undefined

	if (!type || !id) {
		checkedId.value = false
		checkingId.value = false
		return
	}

	checkingId.value = true
	try {
		if (type === 'project') {
			const project = (await useBaseFetch(`project/${id}`)) as Project
			currentProject.value = project
			itemIcon.value = project.icon_url
			itemName.value = project.title
			itemLink.value = `/project/${project.id}`
			itemId.value = project.id
			itemIssueTracker.value = project.issues_url
		} else if (type === 'version') {
			const version = (await useBaseFetch(`version/${id}`)) as Version
			currentVersion.value = version
			itemIcon.value = VersionIcon
			itemName.value = version.version_number
			itemLink.value = `project/${version.project_id}/version/${version.id}`
			itemId.value = version.id
		} else if (type === 'user') {
			const user = (await useBaseFetch(`user/${id}`)) as User
			currentUser.value = user
			itemIcon.value = user.avatar_url
			itemName.value = user.username
			itemLink.value = `/user/${user.username}`
			itemId.value = user.id
		}
	} catch {
		// do nothing
	}
	checkedId.value = true
	checkingId.value = false
}

const reportItems = ['project', 'version', 'user']
const dummyProjectReportTypes = ['missing-disclosure', 'ai-images', 'fully-ai-generated'] as const
const reportTypes = computed(() => {
	const types = [...tags.value.reportTypes]
	if (reportItem.value === 'project') {
		const otherIndex = types.indexOf('other')
		if (otherIndex === -1) {
			types.push(...dummyProjectReportTypes)
		} else {
			types.splice(otherIndex, 0, ...dummyProjectReportTypes)
		}
	}
	return types
})
const disableReporting = computed(() => dummyProjectReportTypes.includes(reportType.value))

const canSubmit = computed(() => {
	return (
		!disableReporting.value &&
		reportItem.value !== '' &&
		reportItemID.value !== '' &&
		reportType.value !== '' &&
		reportBody.value.trim() !== ''
	)
})

const submissionValidation = () => {
	if (!canSubmit.value) {
		throw new Error('Please fill out all required fields')
	}

	if (reportItem.value === '') {
		throw new Error('Please select a report item')
	}

	if (reportItemID.value === '') {
		throw new Error('Please enter a report item ID')
	}

	if (reportType.value === '') {
		throw new Error('Please select a report type')
	}

	if (reportBody.value.trim() === '') {
		throw new Error('Please enter a report body')
	}

	return true
}

const capitalizeString = (value?: string) => {
	if (!value) return ''
	return value?.charAt(0).toUpperCase() + value?.slice(1)
}

const submitReport = async () => {
	submitLoading.value = true

	let data: {
		[key: string]: unknown
	} = {
		report_type: reportType.value,
		item_type: reportItem.value,
		item_id: reportItemID.value,
		body: reportBody.value,
	}

	function takeNLast<T>(arr: T[], n: number): T[] {
		return arr.slice(Math.max(arr.length - n, 0))
	}

	if (uploadedImageIDs.value.length > 0) {
		data = {
			...data,
			uploaded_images: takeNLast(uploadedImageIDs.value, 10),
		}
	}

	try {
		submissionValidation()
	} catch (error) {
		submitLoading.value = false

		if (error instanceof Error) {
			addNotification({
				title: formatMessage(commonMessages.errorNotificationTitle),
				text: error.message,
				type: 'error',
			})
		}

		return
	}

	try {
		const response = (await useBaseFetch('report', {
			method: 'POST',
			body: data,
		})) as { id: string }

		submitLoading.value = false

		if (response?.id) {
			navigateTo(`/dashboard/report/${response.id}`)
		}
	} catch (error) {
		submitLoading.value = false

		if (error instanceof Error) {
			addNotification({
				title: formatMessage(commonMessages.errorNotificationTitle),
				text: error.message,
				type: 'error',
			})
		}

		throw error
	}
}

const onImageUpload = async (file: File) => {
	const item = await useImageUpload(file, { context: 'report' })
	uploadedImageIDs.value.push(item.id)
	return item.url
}

const messages = defineMessages({
	reportContent: {
		id: 'report.report-content',
		defaultMessage: '向审核员举报内容',
	},
	reportItem: {
		id: 'report.report-item',
		defaultMessage: '向审核员举报 {title}',
	},
	alreadyReportedItem: {
		id: 'report.already-reported',
		defaultMessage: '你已举报过 {title}',
	},
	alreadyReportedDescription: {
		id: 'report.already-reported-description',
		defaultMessage:
			'你已有一个针对此 {item} 的未处理举报。如果你有更多信息，可以为举报补充更多细节。',
	},
	backToItem: {
		id: 'report.back-to-item',
		defaultMessage: '返回 {item}',
	},
	goToReport: {
		id: 'report.go-to-report',
		defaultMessage: '前往举报',
	},
	pleaseReport: {
		id: 'report.please-report',
		defaultMessage: '请举报：',
	},
	formNotFor: {
		id: 'report.form-not-for',
		defaultMessage: '此表单不适用于：',
	},
	violation: {
		id: 'report.for.violation',
		defaultMessage:
			'违反 Moningm <rules-link>规则</rules-link> 或 <terms-link>使用条款</terms-link>',
	},
	violationDescription: {
		id: 'report.for.violation.description',
		defaultMessage: '包括恶意、垃圾信息、冒犯性、欺骗性、误导性及违法内容。',
	},
	bugReports: {
		id: 'report.not-for.bug-reports',
		defaultMessage: '错误报告',
	},
	bugReportsDescription: {
		id: 'report.not-for.bug-reports.description',
		defaultMessage: '你可以在其 <issues-link>问题追踪器</issues-link> 中报告错误。',
	},
	dmcaTakedown: {
		id: 'report.not-for.dmca',
		defaultMessage: 'DMCA 下架请求',
	},
	dmcaTakedownDescription: {
		id: 'report.not-for.dmca.description',
		defaultMessage: '请参阅我们的 <policy-link>版权政策</policy-link>。',
	},
	whatContentType: {
		id: 'report.question.content-type',
		defaultMessage: '你要举报什么类型的内容？',
	},
	whatContentId: {
		id: 'report.question.content-id',
		defaultMessage: '该 {item} 的 ID 是什么？',
	},
	whatReportReason: {
		id: 'report.question.report-reason',
		defaultMessage: '此 {item} 违反了 Modrinth 的哪条规则？',
	},
	checking: {
		id: 'report.checking',
		defaultMessage: '正在检查 {item}...',
	},
	couldNotFind: {
		id: 'report.could-not-find',
		defaultMessage: '未找到 {item}',
	},
	reportBodyTitle: {
		id: 'report.body.title',
		defaultMessage: '请为你的举报提供更多背景信息',
	},
	reportBodyDescription: {
		id: 'report.body.description',
		defaultMessage: '如有可能且相关，请附上链接和图片。内容为空或信息不足的举报将被关闭并忽略。',
	},
	submitReport: {
		id: 'report.submit',
		defaultMessage: '提交举报',
	},
	checkBackLater: {
		id: 'report.note.check-back-later.b',
		defaultMessage:
			'我们希望能在不久的将来开始接受此类举报！感谢你的耐心，以及为让 Moningm 更安全、更完善所做的努力！',
	},
})

const warnings: Record<string, MessageDescriptor[]> = {
	copyright: [
		defineMessage({
			id: 'report.note.copyright.1',
			defaultMessage: '请注意，你提交的 *不是* DMCA 下架请求，而是关于内容被重新上传的举报。',
		}),
		defineMessage({
			id: 'report.note.copyright.2',
			defaultMessage:
				'如果你想改为提交 DMCA 下架请求（这属于法律行动），请参阅我们的 <copyright-policy-link>版权政策</copyright-policy-link>。',
		}),
	],
	malicious: [
		defineMessage({
			id: 'report.note.malicious.1',
			defaultMessage: '针对恶意或欺骗性内容的举报必须包含该行为的有力证据，例如代码示例。',
		}),
		defineMessage({
			id: 'report.note.malicious.2',
			defaultMessage:
				'来自 Microsoft Defender、VirusTotal 或 AI 恶意软件检测的摘要不足以作为证据，将不被接受。',
		}),
	],
	'missing-disclosure': [
		defineMessage({
			id: 'report.note.missing-disclosure.1b',
			defaultMessage: `我们目前暂不接受关于缺少披露信息的举报，因为我们正在重建审核工具，以更好地处理举报。`,
		}),
		messages.checkBackLater,
	],
	'ai-images': [
		defineMessage({
			id: 'report.note.ai-images.1b',
			defaultMessage: `我们目前暂不接受关于 AI 生成图像的举报，因为我们正在重建审核工具，以更好地处理举报。`,
		}),
		messages.checkBackLater,
	],
	'fully-ai-generated': [
		defineMessage({
			id: 'report.note.fully-ai-generated.1b',
			defaultMessage: `我们目前暂不接受关于完全由 AI 生成的项目举报，因为我们正在重建审核工具，以更好地处理举报。`,
		}),
		messages.checkBackLater,
	],
}
</script>

<style scoped lang="scss">
.page {
	padding: 1rem;
	margin-left: auto;
	margin-right: auto;
	max-width: 56rem;
}
</style>

<template>
	<div>
		<ProjectIssueCard
			location="links"
			target="modify_links"
			:field-action="linksIssueAction"
			class="mb-4"
		/>
		<ConfirmLeaveModal ref="confirmLeaveModal" />
		<div class="flex min-w-0 flex-col gap-8">
			<section v-for="section in linkSections" :key="section.id" class="min-w-0">
				<div class="mb-2.5 flex flex-wrap items-center justify-between gap-3">
					<h2 class="m-0 text-2xl font-semibold">{{ section.title }}</h2>
					<TeleportOverflowMenu
						v-if="section.id === 'donations' && section.rows.length > 0"
						:options="donationPlatformOptions"
						:label="formatMessage(messages.addLink)"
						:disabled="saving || !hasPermission || donationPlatformOptions.length === 0"
						:icon-only="false"
						type="outlined"
						placement="bottom-end"
					>
						<PlusIcon aria-hidden="true" />
						{{ formatMessage(messages.addLink) }}
					</TeleportOverflowMenu>
				</div>
				<Table
					:columns="section.columns"
					:data="section.rows"
					row-key="id"
					:table-min-width="section.rows.length ? '36rem' : undefined"
				>
					<template #header-url="{ column }">
						<span class="ml-3.5">{{ column.label }}</span>
					</template>
					<template #empty-state>
						<EmptyState :description="formatMessage(messages.donationsDescription)" class="my-4">
							<template #actions>
								<TeleportOverflowMenu
									:options="donationPlatformOptions"
									:label="formatMessage(messages.addLink)"
									:disabled="saving || !hasPermission || donationPlatformOptions.length === 0"
									:icon-only="false"
									type="outlined"
									placement="bottom-start"
									class="-mt-4"
								>
									<PlusIcon aria-hidden="true" />
									{{ formatMessage(messages.addLink) }}
								</TeleportOverflowMenu>
							</template>
						</EmptyState>
					</template>
					<template #cell-name="{ row }">
						<label v-tooltip="row.description" :for="row.inputId" class="font-medium">
							{{ row.name }}
						</label>
					</template>
					<template #cell-url="{ row }">
						<div class="flex min-w-0 items-center gap-2">
							<Input
								:id="row.inputId"
								:model-value="row.value"
								:type="row.donation?.mode === 'username' ? 'text' : 'url'"
								:placeholder="
									row.donation
										? donationPlaceholder(row.donation)
										: formatMessage(messages.urlPlaceholder)
								"
								:maxlength="2048"
								:disabled="saving || !hasPermission"
								:aria-describedby="row.inputId + '-help'"
								autocapitalize="none"
								autocomplete="off"
								:spellcheck="false"
								wrapper-class="min-w-0 flex-1 !bg-surface-3 !border-surface-4 !text-contrast"
								input-class="!text-contrast"
								@update:model-value="changeLink(row, $event)"
							/>
							<Tabs
								v-if="row.donation?.id && usernamePrefixes[row.donation.id]"
								:value="row.donation.mode"
								:tabs="donationModeTabs"
								:disabled="saving || !hasPermission"
								color="gray"
								class="shrink-0"
								@update:value="changeDonationMode(row.donation, $event)"
							/>
							<IconButton
								v-tooltip="
									visitUrl(row.url)
										? formatMessage(messages.visitLink, { url: visitUrl(row.url) })
										: null
								"
								type="base"
								class="shrink-0"
								:label="formatMessage(messages.visitLink, { url: visitUrl(row.url) })"
								:disabled="!visitUrl(row.url)"
								@mousedown.stop
								@click.stop="visitLink(row.url)"
							>
								<ExternalIcon />
							</IconButton>
							<IconButton
								v-if="row.donation"
								v-tooltip="formatMessage(messages.removeDonation)"
								type="base"
								class="shrink-0"
								:label="formatMessage(messages.removeDonation)"
								:disabled="saving || !hasPermission"
								@click.stop="removeDonation(row.donation)"
							>
								<XIcon />
							</IconButton>
						</div>
						<span :id="row.inputId + '-help'" class="sr-only">{{ row.description }}</span>
						<div class="mt-2.5 empty:hidden">
							<template v-if="row.field">
								<ValidationMessage
									:check="savedFieldMessages(row.field)"
									:project-field="saved[row.field]"
									:current-field="current[row.field]"
								/>
								<ValidationMessage :check="saveValidation.forField(row.field)" />
							</template>
							<template v-else-if="row.donation">
								<ValidationMessage :check="donationMessages(row.donation)" />
							</template>
						</div>
					</template>
				</Table>
			</section>
		</div>
		<ValidationMessage :check="otherSaveMessages" class="my-4" />
		<UnsavedChangesPopup
			:original="original"
			:modified="modified"
			:saving="saving"
			:can-save="canSave"
			@reset="reset"
			@save="save"
		/>
	</div>
</template>

<script setup lang="ts">
import type { Labrinth } from '@modrinth/api-client'
import { ExternalIcon, PlusIcon, XIcon } from '@modrinth/assets'
import {
	commonProjectSettingsMessages,
	ConfirmLeaveModal,
	defineMessages,
	EmptyState,
	IconButton,
	injectNotificationManager,
	injectProjectPageContext,
	Input,
	Table,
	type TableColumn,
	Tabs,
	type TabsValue,
	TeleportOverflowMenu,
	UnsavedChangesPopup,
	usePageLeaveSafety,
	useSavable,
	useVIntl,
} from '@modrinth/ui'
import { isAdmin } from '@modrinth/utils'

import ValidationMessage from '@/components/ValidationMessage.vue'
import ProjectIssueCard from '~/components/ui/project-issue-card/index.vue'
import { useProjectIssueFieldAction } from '~/composables/project-issue-field-action'
import { useProjectNagMessages } from '~/composables/project-nag-validation'
import { useProjectSaveValidation } from '~/composables/project-save-validation'
import {
	type DonationInput,
	donationInput,
	donationUsernamePrefixes as usernamePrefixes,
	setDonationInput,
	toggleDonationInput,
} from '~/helpers/donation-links'
import { normalizeProjectUrl } from '~/helpers/project-url'

type EditableLinkField = 'discord' | 'issues' | 'site' | 'source' | 'store' | 'wiki'
type EditableLinks = Partial<Record<EditableLinkField, string>>
type ProjectLinkUrls = Labrinth.Projects.v3.Project['link_urls']

interface DonationRow extends DonationInput {
	key: number
}

type LinkTableRow = {
	id: string
	inputId: string
	name: string
	description: string
	value: string
	url: string
	field?: EditableLinkField
	donation?: DonationRow
}

const messages = defineMessages({
	title: { id: 'project.settings.links.title', defaultMessage: '链接' },
	issues: { id: 'project.settings.links.issues', defaultMessage: '问题追踪器' },
	issuesDescription: {
		id: 'project.settings.links.issues-description',
		defaultMessage: '供用户报告项目缺陷、问题和疑虑的地方。',
	},
	source: { id: 'project.settings.links.source', defaultMessage: '源代码' },
	sourceDescription: {
		id: 'project.settings.links.source-description',
		defaultMessage: '包含项目源代码的页面或仓库',
	},
	wiki: { id: 'project.settings.links.wiki', defaultMessage: 'Wiki 页面' },
	wikiDescription: {
		id: 'project.settings.links.wiki-description',
		defaultMessage: '包含项目相关信息、文档和帮助的页面。',
	},
	discord: { id: 'project.settings.links.discord', defaultMessage: 'Discord 邀请' },
	discordDescription: {
		id: 'project.settings.links.discord-description',
		defaultMessage: '指向你的 Discord 服务器的邀请链接。',
	},
	site: { id: 'project.settings.links.site', defaultMessage: '网站' },
	siteDescription: {
		id: 'project.settings.links.site-description',
		defaultMessage: '你服务器的官方网站。',
	},
	store: { id: 'project.settings.links.store', defaultMessage: '商店' },
	storeDescription: {
		id: 'project.settings.links.store-description',
		defaultMessage: '指向你的服务器商店或商铺的链接。',
	},
	linkType: { id: 'project.settings.links.link-type', defaultMessage: '链接类型' },
	donationPlatform: { id: 'project.settings.links.donation-platform', defaultMessage: '平台' },
	donationLink: { id: 'project.settings.links.donation-link', defaultMessage: '链接' },
	donations: { id: 'project.settings.links.donations', defaultMessage: '捐赠链接' },
	addLink: { id: 'project.settings.links.add-link', defaultMessage: '添加链接' },
	removeDonation: {
		id: 'project.settings.links.remove-donation-link',
		defaultMessage: '移除捐赠链接',
	},
	donationsDescription: {
		id: 'project.settings.links.donations-description',
		defaultMessage: '添加捐赠链接，让用户可以直接支持你。',
	},
	urlPlaceholder: {
		id: 'project.settings.links.url-placeholder',
		defaultMessage: '输入有效的 URL',
	},
	donationUsernamePlaceholder: {
		id: 'project.settings.links.donation-username-placeholder',
		defaultMessage: '输入你的 {platform} 用户名',
	},
	visitLink: {
		id: 'project.settings.links.visit-link',
		defaultMessage: '访问 {url}',
	},
	donationUrl: {
		id: 'project.settings.links.donation-url',
		defaultMessage: 'URL',
	},
	donationUsername: {
		id: 'project.settings.links.donation-username',
		defaultMessage: '用户名',
	},
	updatedTitle: { id: 'project.settings.links.updated-title', defaultMessage: '链接已更新' },
	updated: {
		id: 'project.settings.links.updated',
		defaultMessage: '你的链接已更新。',
	},
	serverDiscord: { id: 'project.settings.links.server-discord', defaultMessage: 'Discord' },
	serverWikiDescription: {
		id: 'project.settings.links.server-wiki-description',
		defaultMessage: '包含服务器相关信息、文档和帮助的页面。',
	},
	serverUpdated: {
		id: 'project.settings.links.server-updated',
		defaultMessage: '你的服务器链接已更新。',
	},
})

const fieldMessages = computed(() => ({
	issues: { title: messages.issues, description: messages.issuesDescription },
	source: { title: messages.source, description: messages.sourceDescription },
	wiki: {
		title: messages.wiki,
		description: isServerProject.value ? messages.serverWikiDescription : messages.wikiDescription,
	},
	discord: {
		title: isServerProject.value ? messages.serverDiscord : messages.discord,
		description: messages.discordDescription,
	},
	site: { title: messages.site, description: messages.siteDescription },
	store: { title: messages.store, description: messages.storeDescription },
}))

const { formatMessage } = useVIntl()
const tags = useGeneratedState()
const { projectV3: project, currentMember, patchProjectV3 } = injectProjectPageContext()
const { addNotification } = injectNotificationManager()
useProjectSettingsHeadTitle(commonProjectSettingsMessages.links)

const isServerProject = computed(() => project.value.minecraft_server != null)
const visibleFields = computed<EditableLinkField[]>(() =>
	isServerProject.value
		? ['site', 'store', 'wiki', 'discord']
		: ['issues', 'source', 'wiki', 'discord'],
)
const hasPermission = computed(
	() =>
		isAdmin(currentMember.value?.user) ||
		((currentMember.value?.permissions ?? 0) & (1 << 2)) !== 0,
)
const {
	saved,
	current,
	reset: resetFields,
} = useSavable<EditableLinks>(
	() =>
		Object.fromEntries(
			visibleFields.value.map((field) => [field, project.value.link_urls?.[field]?.url ?? '']),
		),
	() => {},
)

let nextRowKey = 0

function makeRow(id?: string, url = ''): DonationRow {
	return { key: nextRowKey++, ...donationInput(id, url) }
}

function donationRowsFromLinks(links?: ProjectLinkUrls): DonationRow[] {
	return tags.value.donationPlatforms.flatMap((platform) =>
		links?.[platform.short]?.url ? [makeRow(platform.short, links[platform.short].url)] : [],
	)
}

const donationLinks = ref(donationRowsFromLinks(project.value.link_urls))
const donationPlatformOptions = computed(() =>
	tags.value.donationPlatforms
		.filter((platform) => !donationLinks.value.some((row) => row.id === platform.short))
		.map((platform) => ({
			id: platform.short,
			label: platform.name,
			action: () => addDonation(platform.short),
		})),
)
const donationModeTabs = computed(() => [
	{ value: 'username', label: formatMessage(messages.donationUsername) },
	{ value: 'url', label: formatMessage(messages.donationUrl) },
])
const linkColumns = computed<TableColumn<'name' | 'url'>[]>(() => [
	{
		key: 'name',
		label: formatMessage(messages.linkType),
		width: '12rem',
		cellClass: 'pr-3 py-3',
	},
	{
		key: 'url',
		label: formatMessage(messages.donationUrl),
		cellClass: 'py-3 pl-1',
	},
])
const linkRows = computed<LinkTableRow[]>(() => [
	...visibleFields.value.map((field) => ({
		id: field,
		inputId: 'project-link-' + field,
		name: formatMessage(fieldMessages.value[field].title),
		description: formatMessage(fieldMessages.value[field].description),
		value: current.value[field] ?? '',
		url: current.value[field] ?? '',
		field,
	})),
	...(isServerProject.value
		? []
		: donationLinks.value.map((donation) => ({
				id: 'donation-' + donation.key,
				inputId: 'donation-link-' + donation.key,
				name: donationPlatformTitle(donation) ?? '',
				description: formatMessage(messages.donationsDescription),
				value: donation.input,
				url: donation.url,
				donation,
			}))),
])
const linkSections = computed(() => [
	{
		id: 'links',
		title: formatMessage(messages.title),
		columns: linkColumns.value,
		rows: linkRows.value.filter((row) => row.field),
	},
	...(isServerProject.value
		? []
		: [
				{
					id: 'donations',
					title: formatMessage(messages.donations),
					columns: linkColumns.value.map((column) => ({
						...column,
						label: formatMessage(
							column.key === 'name' ? messages.donationPlatform : messages.donationLink,
						),
					})),
					rows: linkRows.value.filter((row) => row.donation),
				},
			]),
])
const savedDonations = computed(() =>
	Object.fromEntries(
		tags.value.donationPlatforms.flatMap((platform) => {
			const url = project.value.link_urls?.[platform.short]?.url
			return url ? [[platform.short, url]] : []
		}),
	),
)
const currentDonations = computed(() =>
	Object.fromEntries(
		donationLinks.value.filter((row) => row.id && row.url).map((row) => [row.id!, row.url]),
	),
)
const original = computed(() => ({
	...saved.value,
	donations: JSON.stringify(
		isServerProject.value ? [] : Object.entries(savedDonations.value).sort(),
	),
}))
const modified = computed(() => ({
	...current.value,
	donations: JSON.stringify(
		isServerProject.value
			? []
			: donationLinks.value
					.filter((row) => row.id && row.url)
					.map((row) => [row.id ?? '', row.url])
					.sort(),
	),
}))
const hasChanges = computed(() => JSON.stringify(original.value) !== JSON.stringify(modified.value))
const { confirmLeaveModal } = usePageLeaveSafety(hasChanges)
const saveValidation = useProjectSaveValidation(() => modified.value)
const otherSaveMessages = computed(() =>
	saveValidation.withoutFields([
		...visibleFields.value,
		...donationLinks.value.flatMap((row) => (row.id ? [row.id] : [])),
	]),
)

const fieldValidation = useProjectNagMessages('link-field')
const sourceRequirement = useProjectNagMessages('source-availability', 'source')

function savedFieldMessages(field: string) {
	return [
		...fieldValidation.value.filter((message) => message.values?.field === field),
		...(field === 'source' ? sourceRequirement.value : []),
	]
}

function donationMessages(row: DonationRow) {
	const rejected = row.id ? saveValidation.forField(row.id) : []
	return rejected.length
		? rejected
		: row.id && row.url === savedDonations.value[row.id]
			? savedFieldMessages(row.id)
			: []
}

function donationPlatformTitle(row: DonationRow) {
	return tags.value.donationPlatforms.find((platform) => platform.short === row.id)?.name ?? row.id
}

function donationPlaceholder(row: DonationRow) {
	if (row.mode !== 'username') return formatMessage(messages.urlPlaceholder)
	return formatMessage(messages.donationUsernamePlaceholder, {
		platform:
			row.id === 'github' ? 'GitHub' : row.id === 'paypal' ? 'PayPal' : donationPlatformTitle(row),
	})
}

async function addDonation(platform: string) {
	if (saving.value || !hasPermission.value) return
	if (!donationPlatformOptions.value.some((option) => option.id === platform)) return
	const row = makeRow(platform)
	donationLinks.value.push(row)
	await nextTick()
	document.getElementById('donation-link-' + row.key)?.focus()
}

function removeDonation(row: DonationRow) {
	if (saving.value || !hasPermission.value) return
	donationLinks.value = donationLinks.value.filter((link) => link.key !== row.key)
}

function changeLink(row: LinkTableRow, value: string | number | undefined) {
	if (row.donation) setDonationInput(row.donation, value ?? '')
	else if (row.field) current.value[row.field] = String(value ?? '')
}

function changeDonationMode(row: DonationRow, mode: TabsValue) {
	if (saving.value || !hasPermission.value || row.mode === mode) return
	if (mode === 'username' || mode === 'url') toggleDonationInput(row)
}

function visitUrl(value: string) {
	try {
		const url = new URL(normalizeProjectUrl(value))
		return ['http:', 'https:'].includes(url.protocol) ? url.href : ''
	} catch {
		return ''
	}
}

function visitLink(value: string) {
	const url = visitUrl(value)
	if (url) window.open(url, '_blank', 'noopener,noreferrer')
}

function reset() {
	resetFields()
	donationLinks.value = donationRowsFromLinks(project.value.link_urls)
	saveValidation.clear()
}

const patchData = computed<Record<string, string | null>>(() => {
	const data: Record<string, string | null> = {}
	for (const field of visibleFields.value) {
		const value = current.value[field] ?? ''
		if (value !== saved.value[field]) data[field] = normalizeProjectUrl(value) || null
	}
	if (!isServerProject.value) {
		for (const platform of tags.value.donationPlatforms) {
			const url = currentDonations.value[platform.short] ?? ''
			if (url !== (savedDonations.value[platform.short] ?? '')) {
				data[platform.short] = normalizeProjectUrl(url) || null
			}
		}
	}
	return data
})
const canSave = computed(
	() =>
		hasPermission.value &&
		hasChanges.value &&
		Object.keys(patchData.value).length > 0 &&
		!saveValidation.messages.value.some((message) => message.severity === 'error'),
)
const saving = ref(false)

const linksIssueAction = useProjectIssueFieldAction({
	draft: () => {
		const linkUrls = Object.fromEntries(
			Object.entries(project.value.link_urls).filter(
				([platform]) => patchData.value[platform] !== null,
			),
		)
		for (const [platform, url] of Object.entries(patchData.value)) {
			if (url !== null) {
				linkUrls[platform] = {
					platform,
					donation: tags.value.donationPlatforms.some((tag) => tag.short === platform),
					url,
				}
			}
		}
		return { link_urls: linkUrls }
	},
	canSave: () => hasPermission.value && !saveValidation.hasErrors.value,
	saving,
	validation: saveValidation,
	save: async () => {
		if (Object.keys(patchData.value).length > 0) {
			await patchProjectV3({ link_urls: patchData.value }, true, true)
		}
		reset()
	},
})

async function save() {
	if (!canSave.value || saving.value) return
	const submittedState = saveValidation.snapshot()
	saving.value = true
	try {
		await patchProjectV3({ link_urls: patchData.value }, true, true)
		reset()
		addNotification({
			title: formatMessage(messages.updatedTitle),
			text: formatMessage(isServerProject.value ? messages.serverUpdated : messages.updated),
			type: 'success',
		})
	} catch (error) {
		saveValidation.capture(error, submittedState)
	} finally {
		saving.value = false
	}
}
</script>

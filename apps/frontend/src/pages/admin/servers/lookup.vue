<template>
	<div>
		<h2 class="m-0 mb-4 text-2xl font-semibold">{{ t('servers.lookup.title', '服务器查询') }}</h2>
		<form class="card flex flex-col gap-3" @submit.prevent="lookupServer">
			<div class="flex flex-col gap-2">
				<label for="server-subdomain">
					<span class="text-lg font-semibold text-contrast">
						{{ t('servers.lookup.subdomain', '服务器子域名') }}
						<span class="text-brand-red">*</span>
					</span>
				</label>
				<Input
					id="server-subdomain"
					v-model="subdomainInput"
					:icon="ServerIcon"
					:error="submitted && !!validationError"
					:placeholder="t('servers.lookup.placeholder', '例如 example 或 example.modrinth.gg')"
					autocomplete="off"
					autocapitalize="none"
					:spellcheck="false"
				/>
				<span v-if="submitted && validationError" class="text-sm font-medium text-red">
					{{ validationError }}
				</span>
			</div>

			<div>
				<Button type="colored" color="brand" native-type="submit" :loading="isLoading">
					<SearchIcon aria-hidden="true" />
					{{ t('servers.lookup.submit', '查询服务器') }}
				</Button>
			</div>

			<Admonition
				v-if="lookupError"
				type="critical"
				:header="t('servers.lookup.failed', '查询失败')"
			>
				{{ lookupError }}
			</Admonition>
		</form>
	</div>
</template>

<script setup lang="ts">
import { ModrinthApiError } from '@modrinth/api-client'
import { SearchIcon, ServerIcon } from '@modrinth/assets'
import { Admonition, Button, injectModrinthClient, Input } from '@modrinth/ui'

import { useAdminChinese } from '~/composables/admin-chinese'

const client = injectModrinthClient()
const t = useAdminChinese()

const subdomainInput = ref('')
const submitted = ref(false)
const isLoading = ref(false)
const lookupError = ref('')

const normalizedSubdomain = computed(() =>
	subdomainInput.value
		.trim()
		.replace(/\.modrinth\.gg$/i, '')
		.toLowerCase(),
)
const validationError = computed(() => {
	if (!normalizedSubdomain.value) {
		return t('servers.lookup.required', '请输入服务器子域名。')
	}

	if (normalizedSubdomain.value.length > 63) {
		return t('servers.lookup.too-long', '子域名不能超过 63 个字符。')
	}

	if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(normalizedSubdomain.value)) {
		return t('servers.lookup.invalid', '只能使用英文字母、数字和连字符，且不能以连字符开头或结尾。')
	}

	return undefined
})

watch(subdomainInput, (value) => {
	const withoutDomain = value.replace(/\.modrinth\.gg$/i, '')
	if (withoutDomain !== value) {
		subdomainInput.value = withoutDomain
	}
	lookupError.value = ''
})

async function lookupServer() {
	if (isLoading.value) {
		return
	}

	submitted.value = true
	lookupError.value = ''

	if (validationError.value) {
		return
	}

	subdomainInput.value = normalizedSubdomain.value
	isLoading.value = true

	try {
		const server = await client.archon.servers_internal.getBySubdomain(normalizedSubdomain.value)
		await navigateTo(`/hosting/manage/${server.id}`)
	} catch (error) {
		if (error instanceof ModrinthApiError && error.statusCode === 404) {
			lookupError.value = t('servers.lookup.not-found', '找不到服务器：{subdomain}.modrinth.gg。', {
				subdomain: normalizedSubdomain.value,
			})
		} else {
			lookupError.value = t('servers.lookup.error', '无法查询服务器，请重试。')
		}
	} finally {
		isLoading.value = false
	}
}
</script>

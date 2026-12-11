import type { ArchiveInput } from './types'

function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function validateArchive(value: unknown): string[] {
	if (!isObject(value)) return ['归档数据必须是一个对象。']
	const errors: string[] = []
	function requiredString(object: Record<string, unknown>, key: string, prefix = '') {
		if (typeof object[key] !== 'string' || !object[key].trim()) {
			errors.push(`${prefix}${key}：请填写非空字符串。`)
		}
	}
	function allowedFields(object: Record<string, unknown>, fields: string[], prefix = '') {
		for (const key of Object.keys(object)) {
			if (!fields.includes(key)) errors.push(`${prefix}${key}：未知字段。`)
		}
	}
	allowedFields(value, [
		'id',
		'name',
		'modrinth_metadata',
		'minecraft_metadata',
		'license',
		'license_terms',
		'files',
	])
	if (value.id !== undefined) requiredString(value, 'id')
	requiredString(value, 'name')
	requiredString(value, 'license')
	if (value.modrinth_metadata != null) {
		if (!isObject(value.modrinth_metadata)) errors.push('modrinth_metadata：必须是一个对象。')
		else {
			allowedFields(
				value.modrinth_metadata,
				['project_id', 'version_id', 'project_type'],
				'modrinth_metadata.',
			)
			for (const key of ['project_id', 'version_id', 'project_type']) {
				requiredString(value.modrinth_metadata, key, 'modrinth_metadata.')
			}
		}
	}
	if (value.minecraft_metadata != null) {
		if (!isObject(value.minecraft_metadata)) errors.push('minecraft_metadata：必须是一个对象。')
		else {
			allowedFields(value.minecraft_metadata, ['version'], 'minecraft_metadata.')
			requiredString(value.minecraft_metadata, 'version', 'minecraft_metadata.')
		}
	}
	if (value.license_terms != null) {
		if (!isObject(value.license_terms)) errors.push('license_terms：必须是一个对象。')
		else {
			const terms = value.license_terms
			allowedFields(
				terms,
				[
					'requires_source',
					'required_redistribution_license',
					'redistribution_allowed',
					'commercial_use_allowed',
					'attribution_required',
				],
				'license_terms.',
			)
			if (terms.requires_source != null && typeof terms.requires_source !== 'string') {
				errors.push('license_terms.requires_source：必须是字符串。')
			}
			for (const key of [
				'redistribution_allowed',
				'commercial_use_allowed',
				'attribution_required',
			]) {
				if (terms[key] != null && typeof terms[key] !== 'boolean') {
					errors.push(`license_terms.${key}：必须为 true 或 false。`)
				}
			}
			if (
				terms.required_redistribution_license != null &&
				(!Array.isArray(terms.required_redistribution_license) ||
					terms.required_redistribution_license.some(
						(item) => typeof item !== 'string' || !item.trim(),
					))
			)
				errors.push(
					'license_terms.required_redistribution_license：必须是仅包含许可协议名称的数组。',
				)
		}
	}
	if (!Array.isArray(value.files))
		errors.push('files：请提供完整文件列表以替换归档；API 不会返回此列表。')
	else
		value.files.forEach((file: unknown, index: number) => {
			const prefix = `files[${index}].`
			if (!isObject(file)) {
				errors.push(`files[${index}]：必须是一个对象。`)
				return
			}
			allowedFields(file, ['path', 'sha512'], prefix)
			if (typeof file.path !== 'string') errors.push(`${prefix}path：必须是字符串。`)
			if (typeof file.sha512 !== 'string' || !/^[a-f\d]{128}$/i.test(file.sha512)) {
				errors.push(`${prefix}sha512：必须是 128 位十六进制字符串。`)
			}
		})
	return errors
}

export function parseImport(json: string, existingIds: Set<string>): ArchiveInput[] {
	let value: unknown
	try {
		value = JSON.parse(json)
	} catch {
		throw new Error('JSON 格式无效。')
	}
	if (!Array.isArray(value) || !value.length) throw new Error('请输入非空的归档 JSON 数组。')
	const errors: string[] = []
	const ids = new Set<string>()
	value.forEach((entry: unknown, index: number) => {
		for (const error of validateArchive(entry)) errors.push(`第 ${index + 1} 条归档：${error}`)
		if (isObject(entry) && typeof entry.id === 'string') {
			if (ids.has(entry.id)) errors.push(`第 ${index + 1} 条归档：ID“${entry.id}”重复。`)
			if (!existingIds.has(entry.id))
				errors.push(`第 ${index + 1} 条归档：ID“${entry.id}”不存在。新建归档时请省略 ID。`)
			ids.add(entry.id)
		}
	})
	if (errors.length) throw new Error(errors.join('\n'))
	return value as ArchiveInput[]
}

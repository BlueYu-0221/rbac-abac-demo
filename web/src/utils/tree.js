// 递归扁平化树
export function flattenTree(nodes = [], result = []) {
  nodes.forEach((node) => {
    result.push(node)
    if (node.children?.length) flattenTree(node.children, result)
  })
  return result
}

// 树数据转 el-tree-select 需要的结构
export function toTreeOptions(nodes = [], labelKey = 'dept_name') {
  return nodes.map((node) => ({
    value: node.id,
    label: node[labelKey],
    disabled: node.disabled || undefined,
    children: node.children?.length ? toTreeOptions(node.children, labelKey) : undefined,
  }))
}

// 根据 id 找部门名称
export function buildIdNameMap(nodes = [], valueKey = 'id', labelKey = 'dept_name') {
  const map = new Map()
  flattenTree(nodes).forEach((node) => map.set(node[valueKey], node[labelKey]))
  return map
}

// data_scope 文案与颜色
export const DATA_SCOPES = [
  { value: 1, label: '全部数据', color: 'danger', desc: '可查看系统内所有部门的数据' },
  { value: 2, label: '本部门及下级', color: 'warning', desc: '可查看本部门及所有递归子部门的数据' },
  { value: 3, label: '本部门数据', color: 'primary', desc: '仅可查看本部门的数据' },
  { value: 4, label: '仅本人数据', color: 'info', desc: '仅可查看自己创建的数据' },
  { value: 5, label: '自定义部门', color: 'success', desc: '可查看角色绑定的指定部门数据' },
]

export const dataScopeLabel = (value) =>
  DATA_SCOPES.find((item) => item.value === Number(value))?.label || '未知范围'

export const dataScopeColor = (value) =>
  DATA_SCOPES.find((item) => item.value === Number(value))?.color || 'info'

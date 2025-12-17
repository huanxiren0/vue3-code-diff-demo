<template>
  <div class="nginx-studio-light">
    <header class="studio-header">
      <div class="brand-area">
        <el-icon :size="22" color="#409eff"><Operation /></el-icon>
        <div class="brand-text">
          <h3>Nginx Config Studio</h3>
        </div>
      </div>
      
      <div class="header-actions">
        <template v-if="isDiffMode">
          <div class="diff-actions">
             <span class="diff-hint">正在对比: <strong>Current</strong> vs <strong>v{{ comparingVersionCode }}</strong></span>
             <el-button @click="exitDiffMode" size="small">退出对比</el-button>
          </div>
        </template>
        
        <template v-else>
           <el-button 
            type="primary" 
            :disabled="!currentFile" 
            @click="saveNewVersion"
          >
            保存配置
          </el-button>
        </template>
      </div>
    </header>

    <div class="studio-body">
      <aside class="sidebar-left">
        <div class="sidebar-header">
          <span>资源列表</span>
          <div class="action-buttons">
            <el-tooltip content="新增文件" placement="bottom">
              <el-button link type="primary" size="small" @click="addNewFile"><el-icon><Plus /></el-icon></el-button>
            </el-tooltip>
            <el-tooltip content="删除当前项" placement="bottom">
              <el-button 
                link 
                type="danger" 
                size="small" 
                :disabled="!currentFile"
                @click="deleteFile(currentFile as TreeNode)"
              >
                <el-icon><Delete /></el-icon>
              </el-button>
            </el-tooltip>
          </div>
        </div>
        <div class="tree-wrapper custom-scrollbar">
          <el-tree
            :data="fileTreeData"
            :props="treeProps"
            highlight-current
            @node-click="handleNodeClick"
            empty-text="暂无文件"
            class="light-tree"
            node-key="pathInfo"
            ref="fileTreeRef"
          >
            <template #default="{ node, data }">
              <span class="tree-node">
                <el-icon v-if="data.isFolder" class="icon-folder"><Folder /></el-icon>
                <el-icon v-else class="icon-file"><Document /></el-icon>
                <span class="label">{{ node.label }}</span>
              </span>
            </template>
          </el-tree>
        </div>
      </aside>

      <main class="editor-area">
        <div v-if="!currentFile" class="empty-state">
          <el-empty description="请选择左侧文件进行编辑" />
        </div>
        
        <div v-else class="monaco-wrapper">
          <div class="editor-instance">
            <DiffEditor
              v-if="isDiffMode"
              height="100%"
              language="nginx"
              theme="vs-dark" 
              :original="diffOriginalContent"
              :modified="currentContent"
              :options="diffOptions"
            />
            <CodeEditor
              v-else
              height="100%"
              language="nginx"
              theme="vs-dark"
              v-model:value="currentContent"
              :options="editorOptions"
            />
          </div>
        </div>
      </main>

      <aside class="sidebar-right">
        
        <div class="right-header">
            文件基本信息
        </div>

        <div class="right-content custom-scrollbar">
          
          <div v-if="currentFile && !currentFile.isFolder" class="basic-info">
            
            <div class="info-item">
              <div class="info-label">文件名称</div>
              <div class="info-value title-value">
                {{ currentFile.label }}
                <el-link type="primary" :underline="false" style="font-size:12px; margin-left:8px">重命名</el-link>
              </div>
            </div>

            <div class="info-item">
              <div class="info-label">完整路径</div>
              <div class="info-value code-font">{{ currentFile.pathInfo }}</div>
            </div>

            <div class="info-item">
              <div class="info-label">父目录</div>
              <div class="info-value code-font">{{ currentFile.parentPath }}</div>
            </div>

            <div class="info-item">
              <div class="info-label">最近更新时间</div>
              <div class="info-value">{{ currentFile.updateTime || '暂无记录' }}</div>
            </div>

            <div class="info-item">
              <div class="info-label">创建时间</div>
              <div class="info-value">{{ currentFile.createTime || '暂无记录' }}</div>
            </div>

            <div class="info-item">
              <div class="info-label">操作人</div>
              <div class="info-value">{{ currentFile.operator || '未知' }}</div>
            </div>
          </div>

          <div v-else-if="currentFile && currentFile.isFolder" class="no-select">
            <p>文件夹信息：{{ currentFile.label }}</p>
            <p>请选中具体文件查看详情。</p>
          </div>

          <div v-else class="no-select">
            <p>请选择左侧文件查看详情</p>
          </div>

        </div>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import { CodeEditor, DiffEditor } from 'monaco-editor-vue3';
import { ElMessage, ElMessageBox, ElTree } from 'element-plus';
import { Folder, Document, Plus, Operation, Delete } from '@element-plus/icons-vue';

// --- 1. 类型定义 ---

interface RawFileItem {
    pathInfo: string;
    parentPath: string;
    operator: string;
    createTime: string;
    updateTime: string;
    delFlag: number;
    content?: string; 
}

interface TreeNode {
  label: string;
  id?: string; // 唯一ID，用于区分同名文件夹
  children?: TreeNode[];
  content?: string;
  // 元数据 (仅文件节点拥有完整信息)
  pathInfo: string; // 文件的完整路径
  parentPath: string; // 文件的父路径
  operator?: string;
  createTime?: string;
  updateTime?: string;
  isFolder: boolean;
}

// --- 2. 文件树构建逻辑 ---

// 初始提供的文件数据
const rawFileList: RawFileItem[] = [
    { pathInfo:"/loulan/app/nginx.conf", parentPath:"/loulan/app", operator:"admin", createTime:"2019-07-05 09:07:07", updateTime:"2019-07-05 09:07:07", delFlag:0, content: 'server { listen 80; }' },
    { pathInfo:"/loulan/config/database.yml", parentPath:"/loulan/config", operator:"admin", createTime:"2019-07-06 10:15:32", updateTime:"2019-07-06 10:15:32", delFlag:0, content: '# DB config' },
    { pathInfo:"/loulan/scripts/startup.sh", parentPath:"/loulan/scripts", operator:"developer", createTime:"2019-07-07 14:22:18", updateTime:"2019-07-07 14:22:18", delFlag:0, content: 'echo start' },
    { pathInfo:"/loulan/docs/readme.md", parentPath:"/loulan/docs", operator:"manager", createTime:"2019-07-08 16:45:05", updateTime:"2019-07-08 16:45:05", delFlag:0, content: '# README' },
    { pathInfo:"/loulan/logs/app.log", parentPath:"/loulan/logs", operator:"admin", createTime:"2019-07-09 08:30:12", updateTime:"2019-07-09 08:30:12", delFlag:0, content: 'log entry...' }
];

// 将扁平列表转换为树结构，确保 /loulan 在最顶层
function buildFileTree(list: RawFileItem[]): TreeNode[] {
    const root: TreeNode = { label: 'ROOT', isFolder: true, pathInfo: '', parentPath: '' };
    const nodeMap: Record<string, TreeNode> = { '': root };

    list.forEach(item => {
        const parts = item.pathInfo.split('/').filter(p => p.length > 0);
        let currentPath = '';
        let parentNode = root;

        parts.forEach((part, index) => {
            const fullPath = currentPath + '/' + part;
            const isLastPart = index === parts.length - 1;

            if (!nodeMap[fullPath]) {
                const isFolder = !isLastPart;

                const newNode: TreeNode = {
                    label: part,
                    isFolder: isFolder,
                    children: isFolder ? [] : undefined,
                    id: isFolder ? Math.random().toString(36).substring(2, 9) : Math.random().toString(36).substring(2, 9),
                    pathInfo: fullPath,
                    parentPath: currentPath,
                    operator: isFolder ? undefined : item.operator,
                    createTime: isFolder ? undefined : item.createTime,
                    updateTime: isFolder ? undefined : item.updateTime,
                    content: isFolder ? undefined : item.content || ''
                };
                
                if (!parentNode.children) parentNode.children = [];
                parentNode.children.push(newNode);
                nodeMap[fullPath] = newNode;
            }
            parentNode = nodeMap[fullPath]; 
            currentPath = fullPath;
        });
    });

    // 返回ROOT的子节点，即从 /loulan 开始展示
    return root.children || [];
}

const fileTreeData = reactive<TreeNode[]>(buildFileTree(rawFileList));

// 递归查找父节点 (用于删除功能)
function findParentNode(tree: TreeNode[], targetNode: TreeNode): TreeNode | null {
    for (const node of tree) {
        if (node.children) {
            if (node.children.includes(targetNode)) {
                return node;
            }
            const found = findParentNode(node.children as TreeNode[], targetNode);
            if (found) return found;
        }
    }
    return null;
}

// --- 3. 状态与计算属性 ---

const currentFile = ref<TreeNode | null>(null);
const currentContent = ref('');
const isDiffMode = ref(false);
const fileTreeRef = ref<InstanceType<typeof ElTree>>(); // 用于操作树组件

// Diff 数据 (精简历史版本后，保留Diff功能)
const diffOriginalContent = ref('');
const comparingVersionId = ref('');
const comparingVersionCode = ref(0);

// Monaco 配置 (深色主题)
const editorOptions = {
  minimap: { enabled: false },
  fontSize: 13,
  fontFamily: "'JetBrains Mono', Consolas, monospace",
  automaticLayout: true,
  theme: 'vs-dark', // 深色主题
  lineNumbers: 'on',
  scrollBeyondLastLine: false
};
const diffOptions = { ...editorOptions, readOnly: true };

const treeProps = { children: 'children', label: 'label' };

// --- 4. 方法实现 ---

const handleNodeClick = (data: TreeNode) => {
  currentFile.value = data;
  if (!data.isFolder) {
    currentContent.value = data.content || '';
  } else {
     // 如果点击了文件夹，清空编辑器内容，但保留选中状态
     currentContent.value = '';
  }
  isDiffMode.value = false;
};

const saveNewVersion = () => {
  if (!currentFile.value || currentFile.value.isFolder) return;
  
  currentFile.value.content = currentContent.value;
  currentFile.value.updateTime = new Date().toLocaleString();
  currentFile.value.operator = 'current_user';
  ElMessage.success(`文件 ${currentFile.value.label} 配置已保存`);
};

// 新增文件功能 (已修复逻辑)
const addNewFile = async () => {
    let parentFolder: TreeNode | null = null;
    let parentPathString = '/loulan'; // 默认路径

    if (!currentFile.value) {
        // 未选中任何节点，默认添加到根节点 /loulan (假设 loulan 是唯一的顶层)
        parentFolder = fileTreeData[0]; 
        if (parentFolder) {
            parentPathString = parentFolder.pathInfo;
        } else {
             ElMessage.error('无法确定根目录');
             return;
        }
    } else if (currentFile.value.isFolder) {
        // 选中文件夹，直接在当前文件夹下创建
        parentFolder = currentFile.value;
        parentPathString = currentFile.value.pathInfo;
    } else {
        // 选中文件，找到其父文件夹
        parentFolder = findParentNode(fileTreeData, currentFile.value);
        if (parentFolder) {
            parentPathString = parentFolder.pathInfo;
        } else {
            ElMessage.error('找不到父目录，无法创建文件');
            return;
        }
    }

    try {
        const { value: fileName } = await ElMessageBox.prompt(
            `将在 [${parentPathString}] 下创建文件，请输入文件名:`, 
            '新增文件', {
            confirmButtonText: '确定',
            cancelButtonText: '取消',
            inputPattern: /^[a-zA-Z0-9_\-.]+$/,
            inputErrorMessage: '文件名不符合规范 (仅允许字母、数字、下划线、中划线和点)'
        });

        if (fileName && parentFolder) {
            const fullPath = parentPathString + '/' + fileName;
            
            // 检查文件名是否重复
            if (parentFolder.children?.some(n => n.label === fileName)) {
                ElMessage.warning('该目录下已存在同名文件或文件夹');
                return;
            }

            const newFile: TreeNode = {
                label: fileName,
                isFolder: false,
                content: `## New File: ${fileName}\n`,
                pathInfo: fullPath,
                parentPath: parentPathString,
                operator: 'current_user',
                createTime: new Date().toLocaleString(),
                updateTime: new Date().toLocaleString(),
                id: Math.random().toString(36).substring(2, 9) // 赋予唯一ID
            };
            
            if (!parentFolder.children) parentFolder.children = [];
            parentFolder.children.unshift(newFile);
            
            // 自动展开父节点并选中新文件
            fileTreeRef.value?.setCurrentKey(newFile.pathInfo);
            fileTreeRef.value?.store.getNode(parentFolder)?.expand();
            handleNodeClick(newFile);
            
            ElMessage.success(`文件 ${fileName} 已创建在 ${parentPathString}`);
        }
    } catch {}
};

// 删除文件/文件夹功能
const deleteFile = async (node: TreeNode | null) => {
    if (!node) return;

    try {
        await ElMessageBox.confirm(
            `确定删除 ${node.isFolder ? '文件夹' : '文件'}: ${node.label} 吗？`,
            '警告', {
            type: 'warning',
            confirmButtonText: '确定删除',
            cancelButtonText: '取消'
        });

        const parentNode = findParentNode(fileTreeData, node);
        if (parentNode && parentNode.children) {
            const index = parentNode.children.findIndex(child => child === node);
            if (index !== -1) {
                parentNode.children.splice(index, 1);
                
                if (currentFile.value === node) {
                    currentFile.value = null;
                    currentContent.value = '';
                }
                ElMessage.success(`${node.isFolder ? '文件夹' : '文件'} ${node.label} 已删除`);
                return;
            }
        }
        ElMessage.error('删除失败，未找到父节点或节点不存在');
    } catch {}
};


// Diff/回滚功能 (虽然移除了历史Tab，但核心对比功能逻辑保留，仅供参考)
const compareVersion = (ver: any) => {
  diffOriginalContent.value = ver.content;
  comparingVersionId.value = ver.id;
  comparingVersionCode.value = ver.version_code;
  isDiffMode.value = true;
};

const restoreVersion = (ver: any) => {
  currentContent.value = ver.content;
  isDiffMode.value = false;
  ElMessage.success(`已回滚至 v${ver.version_code}`);
};

const exitDiffMode = () => isDiffMode.value = false;
</script>

<style scoped>
/* 字体引入 */
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono&display=swap');

/* 整体风格为 Light (浅色) */
.nginx-studio-light {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: #ffffff;
  font-family: 'Inter', -apple-system, sans-serif;
  color: #303133;
}

/* Header */
.studio-header {
  height: 56px;
  border-bottom: 1px solid #dcdfe6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  background: #fff;
}
.brand-area { display: flex; align-items: center; gap: 8px; }
.brand-text h3 { margin: 0; font-size: 16px; font-weight: 600; color: #303133; }
.diff-actions { display: flex; align-items: center; gap: 12px; }
.diff-hint { font-size: 13px; color: #606266; margin-right: 10px; }

.studio-body { flex: 1; display: flex; overflow: hidden; }

/* Left Sidebar: 资源列表 */
.sidebar-left {
  width: 260px;
  border-right: 1px solid #dcdfe6;
  background: #fcfcfc;
  display: flex;
  flex-direction: column;
}
.sidebar-header {
  padding: 10px 16px;
  font-weight: 600;
  color: #606266;
  font-size: 13px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #ebeef5;
}
.action-buttons {
    display: flex;
    gap: 8px;
}
.tree-wrapper { flex: 1; padding: 10px 0; overflow-y: auto; }
.light-tree { background: transparent; }
:deep(.el-tree-node__content) { height: 32px; margin: 0 5px; border-radius: 4px; }
:deep(.el-tree-node__content:hover) { background-color: #f0f2f5; }
:deep(.el-tree-node.is-current > .el-tree-node__content) { background-color: #ecf5ff; color: #409eff; }
.tree-node { display: flex; align-items: center; gap: 6px; font-size: 13px; }
.icon-folder { color: #e6a23c; }
.icon-file { color: #909399; }

/* Center: 编辑器区域 (深色背景) */
.editor-area { 
    flex: 1; 
    display: flex; 
    flex-direction: column; 
    background: #1e1e1e; /* Monaco Dark BG */
}
.monaco-wrapper { width: 100%; height: 100%; }
.editor-instance { width: 100%; height: 100%; }
.empty-state { height: 100%; display: flex; align-items: center; justify-content: center; background: #fff; }

/* Right Sidebar: 详情面板 (浅色, 精简版) */
.sidebar-right {
  width: 320px;
  border-left: 1px solid #dcdfe6;
  background: #ffffff;
  display: flex;
  flex-direction: column;
}
.right-header {
    padding: 14px 20px;
    font-size: 14px;
    font-weight: 600;
    color: #303133;
    border-bottom: 1px solid #ebeef5;
}

.right-content { flex: 1; padding: 20px; overflow-y: auto; }

/* Basic Info Styles */
.basic-info { padding-top: 5px; }
.info-item { margin-bottom: 18px; }
.info-label { font-size: 12px; color: #909399; margin-bottom: 4px; }
.info-value { font-size: 14px; color: #303133; }
.title-value { font-weight: 600; font-size: 15px; display: flex; align-items: center; }
.code-font { 
    font-family: 'JetBrains Mono', monospace; 
    background: #f5f7fa; 
    padding: 2px 4px; 
    border-radius: 3px; 
    display: inline-block; 
    word-break: break-all;
    max-width: 100%; 
}

.no-select { text-align: center; color: #909399; margin-top: 40px; font-size: 13px; padding: 0 10px; }

/* Scrollbar */
.custom-scrollbar::-webkit-scrollbar { width: 6px; }
.custom-scrollbar::-webkit-scrollbar-thumb { background: #e4e7ed; border-radius: 3px; }
.custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
</style>
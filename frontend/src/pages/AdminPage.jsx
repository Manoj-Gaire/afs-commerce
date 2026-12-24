import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShoppingBag,
  Star,
  Trash2,
  X,
  XCircle,
} from 'lucide-react'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import SuccessMessage from '../components/ui/SuccessMessage'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import EmptyState from '../components/ui/EmptyState'
import { cn } from '../lib/cn'
import { formatPrice } from '../lib/format'
import { fieldBase, fieldError, fieldIdle } from '../lib/formStyles'
import { useAuth } from '../context/AuthContext'
import { CATEGORIES, SUBCATEGORIES } from '../lib/products'
import {
  addProductImages,
  createProduct,
  deleteProduct,
  getProducts,
  removeProductImage,
  setProductPrimaryImage,
  updateProduct,
  updateProductStock,
  toggleProductActive,
} from '../services/productService'
import {
  getAllOrders,
  getAdminOrderById,
  getOrderStats,
  updateOrderStatus,
} from '../services/orderService'
import {
  ORDER_STATUSES,
  ORDER_STATUS_ACTIONS,
  PAYMENT_STATUS_STYLES,
  STATUS_STYLES,
  formatOrderDateTime,
  getStatusHistory,
  orderDisplayId,
  paymentMethodLabel,
  paymentStatusLabel,
  statusLabel,
  updatedByLabel,
} from '../lib/orders'

const STATUSES_NEEDING_CONFIRMATION = ['shipped', 'out_for_delivery', 'delivered', 'cancelled']
const ORDER_PAGE_SIZES = [5, 10, 20, 50]
const ORDER_SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'total_desc', label: 'Total: high to low' },
  { value: 'total_asc', label: 'Total: low to high' },
  { value: 'status', label: 'Status' },
]

const MAX_IMAGES = 6
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
const ACCEPT_IMAGES_ATTR = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp'

const EMPTY_FORM = {
  name: '',
  sku: '',
  category: 'men',
  subcategory: '',
  price: '',
  compareAtPrice: '',
  stock: '',
  description: '',
  brand: '',
  sizes: '',
  colors: '',
  tags: '',
  badge: '',
  isActive: true,
  isFeatured: false,
}

const STAT_ICONS = {
  'Total products': Package,
  'Active products': Eye,
  'Inactive products': EyeOff,
  'Out of stock': XCircle,
  'Low stock (≤5)': ShieldAlert,
  Orders: ShoppingBag,
}

const labelClass =
  'mb-1.5 block text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink/60'

const selectClass =
  'h-12 rounded-xl border border-line bg-paper pl-3.5 pr-10 text-sm text-ink transition-all duration-200 hover:border-line-strong focus:border-bronze focus:outline-none focus:ring-4 focus:ring-bronze/15'

const selectSmClass =
  'h-10 rounded-xl border border-line bg-paper pl-3 pr-9 text-sm text-ink transition-all duration-200 hover:border-line-strong focus:border-bronze focus:outline-none focus:ring-4 focus:ring-bronze/15 disabled:opacity-60'

const thClass = 'px-4 py-3.5 font-semibold'

const tableHeadRow =
  'border-b border-line bg-cream/70 text-[0.64rem] uppercase tracking-[0.14em] text-muted'

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function PanelHeading({ eyebrow, title, description, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-2.5">
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.02em] text-ink sm:text-3xl">
          {title}
        </h2>
        {description ? (
          <p className="max-w-2xl text-sm leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  )
}

export default function AdminPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'

  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [existingImages, setExistingImages] = useState([])
  const [existingPrimary, setExistingPrimary] = useState(null)
  const [files, setFiles] = useState([])
  const [imagePreviews, setImagePreviews] = useState([])
  // { source: 'existing', url } | { source: 'new', index } | null
  const [primarySelection, setPrimarySelection] = useState(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const formErrorRef = useRef(null)
  const [saving, setSaving] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [stockEditId, setStockEditId] = useState(null)
  const [stockEditValue, setStockEditValue] = useState('')
  const [imageBusyId, setImageBusyId] = useState(null)
  const [imageAddBusyId, setImageAddBusyId] = useState(null)

  const [orderSearch, setOrderSearch] = useState('')
  const [debouncedOrderSearch, setDebouncedOrderSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('all')
  const [orderSort, setOrderSort] = useState('newest')
  const [orderPage, setOrderPage] = useState(1)
  const [orderLimit, setOrderLimit] = useState(10)
  const [orderTotal, setOrderTotal] = useState(0)
  const [orderPages, setOrderPages] = useState(1)
  const [orderStats, setOrderStats] = useState(null)
  const [orderLoading, setOrderLoading] = useState(true)
  const [viewOrder, setViewOrder] = useState(null)
  const [viewOrderLoading, setViewOrderLoading] = useState(false)
  const [statusNote, setStatusNote] = useState('')
  const [pendingStatus, setPendingStatus] = useState(null)
  const [updatingOrderId, setUpdatingOrderId] = useState(null)
  const [orderError, setOrderError] = useState('')

  // The submit button sits at the bottom of the long product form; bring the
  // backend error banner into view so failures (e.g. Cloudinary config or
  // validation errors) are never missed.
  useEffect(() => {
    if (formError) {
      formErrorRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  }, [formError])

  const loadOrderStats = useCallback(async () => {
    try {
      setOrderStats(await getOrderStats())
    } catch {
      // Stats are supplementary; the order list still works if they fail.
    }
  }, [])

  const loadOrders = useCallback(async () => {
    setOrderLoading(true)
    setOrderError('')
    try {
      const data = await getAllOrders({
        status: orderStatusFilter,
        q: debouncedOrderSearch,
        sort: orderSort,
        page: orderPage,
        limit: orderLimit,
      })
      setOrders(data.orders)
      setOrderTotal(data.total)
      setOrderPages(data.pages)
      // If the requested page disappeared (e.g. after a filter change or an
      // order moving out of the filtered status), jump to the last valid page.
      if (orderPage > data.pages) setOrderPage(data.pages)
    } catch (loadError) {
      setOrderError(loadError?.message || 'Unable to load orders right now.')
      setOrders([])
      setOrderTotal(0)
      setOrderPages(1)
    } finally {
      setOrderLoading(false)
    }
  }, [orderStatusFilter, debouncedOrderSearch, orderSort, orderPage, orderLimit])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const productList = await getProducts({ limit: 100, includeInactive: true })
      setProducts(productList)
    } catch (loadError) {
      setError(loadError?.message || 'Unable to load the admin dashboard.')
    } finally {
      setLoading(false)
    }
    await loadOrderStats()
  }, [loadOrderStats])

  useEffect(() => {
    if (isAdmin) loadAll()
    else setLoading(false)
  }, [isAdmin, loadAll])

  // Debounce the order search box so the server isn't queried on every keypress.
  useEffect(() => {
    if (!isAdmin) return undefined
    const timer = setTimeout(() => {
      setDebouncedOrderSearch(orderSearch.trim())
      setOrderPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [isAdmin, orderSearch])

  useEffect(() => {
    if (isAdmin) loadOrders()
  }, [isAdmin, loadOrders])

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase()
    return products.filter((product) => {
      if (categoryFilter !== 'all' && product.categoryKey !== categoryFilter) return false
      if (statusFilter === 'active' && product.isActive === false) return false
      if (statusFilter === 'inactive' && product.isActive !== false) return false
      if (query) {
        const haystack = [product.name, product.sku].filter(Boolean).join(' ').toLowerCase()
        if (!haystack.includes(query)) return false
      }
      return true
    })
  }, [products, search, categoryFilter, statusFilter])

  const hasActiveFilters = search.trim() !== '' || categoryFilter !== 'all' || statusFilter !== 'all'

  const clearFilters = () => {
    setSearch('')
    setCategoryFilter('all')
    setStatusFilter('all')
  }

  const stats = useMemo(
    () => [
      { label: 'Total products', value: products.length },
      { label: 'Active products', value: products.filter((p) => p.isActive !== false).length },
      { label: 'Inactive products', value: products.filter((p) => p.isActive === false).length },
      { label: 'Out of stock', value: products.filter((p) => p.stock === 0).length },
      {
        label: 'Low stock (≤5)',
        value: products.filter((p) => p.stock > 0 && p.stock <= 5).length,
      },
      { label: 'Orders', value: orderStats?.totalOrders ?? 0 },
    ],
    [products, orderStats],
  )

  // Most recently added products (for the "Recent products" requirement).
  const recentProducts = useMemo(() => {
    const sorted = [...products].sort(
      (a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0),
    )
    return sorted.slice(0, 5)
  }, [products])

  const orderStatCards = useMemo(() => {
    const byStatus = orderStats?.byStatus ?? {}
    return [
      { key: 'all', label: 'Total Orders', value: orderStats?.totalOrders ?? 0 },
      ...ORDER_STATUSES.map((status) => ({
        key: status,
        label: statusLabel(status),
        value: byStatus[status] ?? 0,
      })),
    ]
  }, [orderStats])

  const orderPageNumbers = useMemo(() => {
    const totalPages = Math.max(1, orderPages)
    const start = Math.max(1, Math.min(orderPage - 2, totalPages - 4))
    const end = Math.min(totalPages, start + 4)
    const pages = []
    for (let page = start; page <= end; page += 1) pages.push(page)
    return pages
  }, [orderPage, orderPages])

  const hasOrderFilters =
    orderSearch.trim() !== '' || orderStatusFilter !== 'all' || orderSort !== 'newest'

  const clearOrderFilters = () => {
    setOrderSearch('')
    setDebouncedOrderSearch('')
    setOrderStatusFilter('all')
    setOrderSort('newest')
    setOrderPage(1)
  }

  if (!isAdmin) {
    return (
      <div className="bg-canvas">
        <Container className="py-16 sm:py-20">
          <EmptyState
            icon={ShieldAlert}
            title="Administrator access required"
            description="The admin panel is only available to accounts with the admin role. Customer accounts cannot manage products, stock, or orders."
            action={
              <Button as="a" href="/" variant="secondary">
                Back to Home
              </Button>
            }
          />
        </Container>
      </div>
    )
  }

  const revokePreviews = (previews) => {
    for (const preview of previews ?? []) {
      if (preview?.url) URL.revokeObjectURL(preview.url)
    }
  }

  const resetFormImages = () => {
    revokePreviews(imagePreviews)
    setExistingImages([])
    setExistingPrimary(null)
    setFiles([])
    setImagePreviews([])
    setPrimarySelection(null)
  }

  const closeForm = () => {
    setFormOpen(false)
    setUploadProgress(0)
    resetFormImages()
  }

  const openCreateForm = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    resetFormImages()
    setUploadProgress(0)
    setFieldErrors({})
    setFormError('')
    setError('')
    setFormOpen(true)
  }

  const openEditForm = (product) => {
    setEditingId(product.id)
    setForm({
      name: product.name,
      sku: product.sku ?? '',
      category: product.categoryKey,
      subcategory: product.subcategory ?? '',
      price: String(product.price),
      compareAtPrice: product.compareAtPrice ? String(product.compareAtPrice) : '',
      stock: String(product.stock),
      description: product.description,
      brand: product.brand ?? '',
      sizes: (product.sizes ?? []).join(', '),
      colors: (product.colors ?? []).join(', '),
      tags: (product.tags ?? []).join(', '),
      badge: product.badge ?? '',
      isActive: product.isActive !== false,
      isFeatured: Boolean(product.isFeatured),
    })
    revokePreviews(imagePreviews)
    setExistingImages(Array.isArray(product.images) ? [...product.images] : [])
    setExistingPrimary(product.primaryImage ?? null)
    setFiles([])
    setImagePreviews([])
    setPrimarySelection(null)
    setUploadProgress(0)
    setFieldErrors({})
    setFormError('')
    setError('')
    setFormOpen(true)
  }

  const setFormField = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }))
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))
  }

  const validateForm = () => {
    const next = {}
    if (!form.name.trim()) next.name = 'Product name is required.'
    const price = Number(form.price)
    if (form.price === '' || !Number.isFinite(price) || price < 0) {
      next.price = 'Enter a valid price of 0 or more.'
    }
    if (form.compareAtPrice !== '') {
      const compare = Number(form.compareAtPrice)
      if (!Number.isFinite(compare) || compare < 0) {
        next.compareAtPrice = 'Enter a valid compare-at price.'
      } else if (Number.isFinite(price) && compare > 0 && compare < price) {
        next.compareAtPrice = 'Compare-at price must be greater than or equal to the price.'
      }
    }
    const stock = Number(form.stock)
    if (form.stock === '' || !Number.isInteger(stock) || stock < 0) {
      next.stock = 'Stock must be a whole number of 0 or more.'
    }
    if (!form.description.trim()) next.description = 'Description is required.'
    if (form.subcategory) {
      if (!SUBCATEGORIES[form.category] || !SUBCATEGORIES[form.category].includes(form.subcategory)) {
        next.subcategory = 'Please choose a valid subcategory for this category.'
      }
    }
    if (form.brand.length > 80) next.brand = 'Brand must be 80 characters or fewer.'
    if (form.sku.trim().length > 60) next.sku = 'SKU must be 60 characters or fewer.'
    if (form.name.trim().length > 120) next.name = 'Product name must be 120 characters or fewer.'
    if (form.description.trim().length > 2000) {
      next.description = 'Description must be 2000 characters or fewer.'
    }
    const tagList = form.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
    if (tagList.length > 20) next.tags = 'A product can have at most 20 tags.'
    return next
  }

  // --- Image management for the product form ---
  // Existing images (when editing) stay in `existingImages` until the form is
  // saved; newly selected files are previewed locally and uploaded on save.
  // `primarySelection` overrides the default primary (original primary, else
  // first existing image, else first new file).

  const handleImageSelect = (event) => {
    const input = event.target
    const selected = Array.from(input.files ?? [])
    input.value = ''
    if (selected.length === 0) return

    const remaining = MAX_IMAGES - existingImages.length - files.length
    if (selected.length > remaining) {
      setFormError(
        remaining <= 0
          ? `A product can have at most ${MAX_IMAGES} images. Remove an image before adding more.`
          : `Only ${remaining} more image ${remaining === 1 ? 'slot is' : 'slots are'} available (maximum ${MAX_IMAGES} images per product).`,
      )
      return
    }

    // Validate each file type and size before creating previews.
    const invalid = selected.find(
      (file) =>
        !ACCEPTED_IMAGE_TYPES.includes(file.type) ||
        !/\.(jpe?g|png|webp)$/i.test(file.name || '') ||
        file.size > MAX_IMAGE_BYTES,
    )
    if (invalid) {
      setFormError('Only JPEG, PNG or WebP images up to 5 MB each are allowed.')
      return
    }

    const nextPreviews = selected.map((file) => ({
      file,
      url: URL.createObjectURL(file),
    }))
    setFiles((prev) => [...prev, ...selected])
    setImagePreviews((prev) => [...prev, ...nextPreviews])
    setFormError('')
  }

  const removeNewPreview = (indexToRemove) => {
    const removed = imagePreviews[indexToRemove]
    if (removed?.url) URL.revokeObjectURL(removed.url)
    setFiles((prev) => prev.filter((_, i) => i !== indexToRemove))
    setImagePreviews((prev) => prev.filter((_, i) => i !== indexToRemove))
    setPrimarySelection((prev) => {
      if (prev?.source !== 'new') return prev
      if (prev.index === indexToRemove) return null
      return prev.index > indexToRemove ? { source: 'new', index: prev.index - 1 } : prev
    })
  }

  const removeExistingImage = (url) => {
    setExistingImages((prev) => prev.filter((item) => item !== url))
    setPrimarySelection((prev) =>
      prev?.source === 'existing' && prev.url === url ? null : prev,
    )
  }

  const handleSave = async (event) => {
    event.preventDefault()
    setFormError('')
    const nextErrors = validateForm()
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const primary = effectivePrimary
    let primaryImage
    let primaryImageIndex
    if (primary?.source === 'existing') {
      primaryImage = primary.url
    } else if (primary?.source === 'new') {
      // Backend image order is kept existing URLs followed by new uploads.
      primaryImageIndex = existingImages.length + primary.index
    }

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      category: form.category,
      subcategory: form.subcategory.trim(),
      price: form.price,
      compareAtPrice: form.compareAtPrice || '',
      stock: form.stock,
      description: form.description.trim(),
      brand: form.brand.trim(),
      sizes: form.sizes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      colors: form.colors
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      tags: form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      badge: form.badge,
      isActive: Boolean(form.isActive),
      isFeatured: Boolean(form.isFeatured),
      images: existingImages,
      ...(primaryImage ? { primaryImage } : {}),
      ...(primaryImageIndex !== undefined && primaryImageIndex !== null
        ? { primaryImageIndex }
        : {}),
    }

    setSaving(true)
    setUploadProgress(0)
    try {
      const onProgress = (percent) => setUploadProgress(percent)
      if (editingId) {
        await updateProduct(editingId, payload, files, onProgress)
        setNotice('Product updated successfully.')
      } else {
        await createProduct(payload, files, onProgress)
        setNotice('Product created successfully.')
      }
      setUploadProgress(100)
      closeForm()
      await loadAll()
    } catch (saveError) {
      if (Array.isArray(saveError?.errors)) {
        const mapped = {}
        for (const detail of saveError.errors) {
          if (detail?.field) mapped[detail.field] = detail.message
        }
        setFieldErrors((prev) => ({ ...prev, ...mapped }))
      }
      setFormError(saveError?.message || 'Unable to save this product.')
    } finally {
      setSaving(false)
      setUploadProgress(0)
    }
  }

  const effectivePrimary = (() => {
    if (
      primarySelection?.source === 'existing' &&
      existingImages.includes(primarySelection.url)
    ) {
      return primarySelection
    }
    if (
      primarySelection?.source === 'new' &&
      primarySelection.index >= 0 &&
      primarySelection.index < files.length
    ) {
      return primarySelection
    }
    const preferredExisting =
      editingId && existingPrimary && existingImages.includes(existingPrimary)
        ? existingPrimary
        : existingImages[0]
    if (preferredExisting) return { source: 'existing', url: preferredExisting }
    if (files.length > 0) return { source: 'new', index: 0 }
    return null
  })()

  const handleDelete = async (product) => {
    setDeletingId(product.id)
    setNotice('')
    setError('')
    try {
      await deleteProduct(product.id)
      setConfirmDeleteId(null)
      setNotice(`“${product.name}” was deleted.`)
      await loadAll()
    } catch (deleteError) {
      setError(deleteError?.message || 'Unable to delete this product.')
    } finally {
      setDeletingId(null)
    }
  }

  const startStockEdit = (product) => {
    setStockEditId(product.id)
    setStockEditValue(String(product.stock))
    setNotice('')
  }

  // --- Image management (remove image / set primary / add images) ---

  const handleRemoveProductImage = async (product, imageId) => {
    setImageBusyId(`${product.id}:${imageId}`)
    setNotice('')
    setError('')
    try {
      await removeProductImage(product.id, imageId)
      setNotice(`Image removed from “${product.name}”.`)
      await loadAll()
    } catch (imageError) {
      setError(imageError?.message || 'Unable to remove the image.')
    } finally {
      setImageBusyId(null)
    }
  }

  const handleSetPrimaryProductImage = async (product, imageId) => {
    setImageBusyId(`${product.id}:${imageId}`)
    setNotice('')
    setError('')
    try {
      await setProductPrimaryImage(product.id, imageId)
      setNotice(`“${product.name}” primary image updated.`)
      await loadAll()
    } catch (imageError) {
      setError(imageError?.message || 'Unable to set the primary image.')
    } finally {
      setImageBusyId(null)
    }
  }

  const handleAddProductImages = async (product, event) => {
    const input = event.target
    const selected = Array.from(input.files ?? [])
    input.value = ''
    if (selected.length === 0) return
    setNotice('')
    setError('')

    const existingCount = (product.images ?? []).length
    const remaining = MAX_IMAGES - existingCount
    if (remaining <= 0) {
      setError(`“${product.name}” already has the maximum of ${MAX_IMAGES} images.`)
      return
    }
    if (selected.length > remaining) {
      setError(
        `“${product.name}” can only accept ${remaining} more image${remaining === 1 ? '' : 's'} (maximum ${MAX_IMAGES}).`,
      )
      return
    }
    const invalid = selected.find(
      (file) =>
        !ACCEPTED_IMAGE_TYPES.includes(file.type) ||
        !/\.(jpe?g|png|webp)$/i.test(file.name || '') ||
        file.size > MAX_IMAGE_BYTES,
    )
    if (invalid) {
      setError('Only JPEG, PNG or WebP images up to 5 MB each are allowed.')
      return
    }

    setImageAddBusyId(product.id)
    try {
      await addProductImages(product.id, selected)
      setNotice(`Image${selected.length === 1 ? '' : 's'} added to “${product.name}”.`)
      await loadAll()
    } catch (imageError) {
      setError(imageError?.message || 'Unable to add images.')
    } finally {
      setImageAddBusyId(null)
    }
  }

  const cancelStockEdit = () => {
    setStockEditId(null)
    setStockEditValue('')
  }

  const saveStockEdit = async (product) => {
    const stock = Number(stockEditValue)
    if (!Number.isInteger(stock) || stock < 0) {
      setError('Stock must be a whole number of 0 or more.')
      return
    }
    try {
      await updateProductStock(product.id, stock)
      setNotice(`Stock for “${product.name}” updated to ${stock}.`)
      setStockEditId(null)
      setStockEditValue('')
      await loadAll()
    } catch (stockError) {
      setError(stockError?.message || 'Unable to update stock.')
    }
  }

  const toggleActive = async (product) => {
    setNotice('')
    setError('')
    try {
      const updated = await toggleProductActive(product.id)
      setNotice(updated ? `“${updated.name}” is now ${updated.isActive ? 'active' : 'inactive'}.` : 'Updated.')
      await loadAll()
    } catch (toggleError) {
      setError(toggleError?.message || 'Unable to update this product.')
    }
  }

  const applyOrderStatus = async (order, status, note = '') => {
    setUpdatingOrderId(order._id)
    setOrderError('')
    try {
      const updated = await updateOrderStatus(order._id, status, note)
      const nextStatus = updated?.status ?? status
      if (updated) {
        setViewOrder((prev) =>
          prev && prev._id === order._id ? { ...prev, ...updated, status: nextStatus } : prev,
        )
      }
      setPendingStatus(null)
      setStatusNote('')
      setNotice(`Order ${orderDisplayId(order)} marked as ${statusLabel(nextStatus)}.`)
      // Refresh the current page (an order may move out of the active status
      // filter), the stats cards and - when stock was adjusted (cancelled or
      // reopened) - the products.
      const stockChanged = nextStatus === 'cancelled' || order.status === 'cancelled'
      await Promise.all([
        loadOrders(),
        loadOrderStats(),
        stockChanged ? loadAll() : Promise.resolve(),
      ])
    } catch (statusError) {
      setPendingStatus(null)
      setOrderError(statusError?.message || 'Unable to update this order.')
    } finally {
      setUpdatingOrderId(null)
    }
  }

  const requestOrderStatus = (order, status, note = '') => {
    if (!order || !ORDER_STATUSES.includes(status) || status === order.status) return
    setOrderError('')
    const reopeningCancelled = order.status === 'cancelled'
    if (STATUSES_NEEDING_CONFIRMATION.includes(status) || reopeningCancelled) {
      setPendingStatus({ order, status, note })
      return
    }
    applyOrderStatus(order, status, note)
  }

  const openOrderDetails = async (order) => {
    setOrderError('')
    setStatusNote('')
    setViewOrder(order)
    setViewOrderLoading(true)
    try {
      const full = await getAdminOrderById(order._id)
      if (full) {
        setViewOrder((prev) => (prev && prev._id === order._id ? { ...prev, ...full } : prev))
      }
    } catch (detailError) {
      setOrderError(detailError?.message || 'Unable to load complete order details.')
    } finally {
      setViewOrderLoading(false)
    }
  }

  // Admins can move an order to any status, so every status except the
  // current one is offered in the detail modal.
  const viewOrderStatusOptions = viewOrder
    ? ORDER_STATUSES.filter((status) => status !== viewOrder.status)
    : []

  const fieldProps = (field) => ({
    value: form[field],
    onChange: setFormField(field),
    'aria-invalid': Boolean(fieldErrors[field]),
    className: cn(fieldBase, fieldErrors[field] ? fieldError : fieldIdle),
  })


  return (
    <div className="bg-canvas">
      <Container className="py-10 sm:py-14 lg:py-16">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-5">
          <SectionHeading
            eyebrow="Administration"
            title="Admin Dashboard"
            description="Manage products, stock, images, and orders."
          />
          <div className="flex flex-wrap items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-line bg-paper px-4 py-2 text-xs text-muted sm:inline-flex">
              Signed in as{' '}
              <span className="font-semibold text-ink">{user?.name || 'Admin'}</span>
            </span>
            <Button onClick={openCreateForm} size="lg">
              <Plus className="h-4 w-4" aria-hidden="true" /> Add New Product
            </Button>
          </div>
        </div>

        {notice ? <SuccessMessage className="mt-8" title="Done" message={notice} /> : null}
        {error ? (
          <div className="mt-8">
            <ErrorMessage title="Something went wrong" message={error} onRetry={loadAll} />
          </div>
        ) : null}

        {/* Stats */}
        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
          {stats.map((stat) => {
            const Icon = STAT_ICONS[stat.label]
            return (
              <div
                key={stat.label}
                className="rounded-2xl border border-line bg-paper p-5 shadow-soft transition-shadow duration-300 hover:shadow-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-muted">
                    {stat.label}
                  </p>
                  {Icon ? (
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-bronze/20 bg-bronze-soft/70 text-bronze-dark">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 font-display text-3xl text-ink">{stat.value}</p>
              </div>
            )
          })}
        </div>

        {/* Recent products */}
        <div className="mt-14">
          <PanelHeading
            eyebrow="Administration"
            title="Recent products"
            description="The five most recently added products."
          />
          {recentProducts.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                icon={Package}
                title="No products yet"
                description="Add a product to see the most recent ones here."
              />
            </div>
          ) : (
            <div className="mt-6 overflow-hidden rounded-[1.75rem] border border-line bg-paper shadow-soft">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left">
                  <thead>
                    <tr className={tableHeadRow}>
                      <th className={thClass}>Product</th>
                      <th className={thClass}>Category</th>
                      <th className={thClass}>Price</th>
                      <th className={thClass}>Stock</th>
                      <th className={thClass}>Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {recentProducts.map((product) => (
                      <tr key={product.id} className="transition-colors hover:bg-cream/50">
                        <td className="px-4 py-3.5 text-sm font-medium text-ink">{product.name}</td>
                        <td className="px-4 py-3.5 text-sm text-ink/70">{product.category}</td>
                        <td className="px-4 py-3.5 text-sm text-ink">
                          {formatPrice(product.price, 'NPR')}
                        </td>
                        <td className="px-4 py-3.5 text-sm text-ink/70">{product.stock}</td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-1 text-[0.68rem] font-semibold',
                              product.isActive === false
                                ? 'bg-red-50 text-red-700'
                                : product.stock === 0
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-emerald-50 text-emerald-700',
                            )}
                          >
                            {product.isActive === false
                              ? 'Inactive'
                              : product.stock === 0
                                ? 'Out of stock'
                                : 'Active'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Product form */}
        {formOpen ? (
          <form
            onSubmit={handleSave}
            noValidate
            className="animate-fade-up mt-10 rounded-[1.75rem] border border-line bg-paper p-6 shadow-card sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-line pb-5">
              <div>
                <span className="eyebrow">{editingId ? 'Edit product' : 'New product'}</span>
                <h2 className="mt-2.5 font-display text-2xl tracking-tight text-ink sm:text-3xl">
                  {editingId ? 'Edit Product' : 'Add Product'}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeForm}
                aria-label="Close product form"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-muted transition-colors hover:border-ink/30 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {formError ? (
              <div ref={formErrorRef}>
                <ErrorMessage className="mt-5" title="Could not save product" message={formError} />
              </div>
            ) : null}

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="admin-name" className={labelClass}>
                  Product name *
                </label>
                <input
                  id="admin-name"
                  type="text"
                  placeholder="e.g. Classic White Cotton Shirt"
                  {...fieldProps('name')}
                />
                {fieldErrors.name ? (
                  <p className="mt-1.5 text-xs text-red-600">{fieldErrors.name}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="admin-category" className={labelClass}>
                  Category *
                </label>
                <select
                  id="admin-category"
                  value={form.category}
                  onChange={setFormField('category')}
                  aria-invalid={Boolean(fieldErrors.category)}
                  className={cn(
                    selectClass,
                    'w-full',
                    fieldErrors.category ? fieldError : fieldIdle,
                  )}
                >
                  {CATEGORIES.map((category) => (
                    <option key={category.key} value={category.key}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="admin-subcategory" className={labelClass}>
                  Subcategory
                </label>
                <select
                  id="admin-subcategory"
                  value={form.subcategory}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, subcategory: event.target.value }))
                  }
                  aria-invalid={Boolean(fieldErrors.subcategory)}
                  className={cn(
                    selectClass,
                    'w-full',
                    fieldErrors.subcategory ? fieldError : fieldIdle,
                  )}
                >
                  <option value="">Select…</option>
                  {(SUBCATEGORIES[form.category] ?? []).map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
                {fieldErrors.subcategory ? (
                  <p className="mt-1.5 text-xs text-red-600">{fieldErrors.subcategory}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="admin-brand" className={labelClass}>
                  Brand
                </label>
                <input
                  id="admin-brand"
                  type="text"
                  placeholder="e.g. Nike"
                  {...fieldProps('brand')}
                />
                {fieldErrors.brand ? (
                  <p className="mt-1.5 text-xs text-red-600">{fieldErrors.brand}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="admin-sku" className={labelClass}>
                  SKU
                </label>
                <input
                  id="admin-sku"
                  type="text"
                  placeholder="e.g. AFS-SHIRT-001 (optional, unique)"
                  maxLength={60}
                  {...fieldProps('sku')}
                />
                {fieldErrors.sku ? (
                  <p className="mt-1.5 text-xs text-red-600">{fieldErrors.sku}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="admin-status" className={labelClass}>
                  Status
                </label>
                <select
                  id="admin-status"
                  value={form.isActive ? 'true' : 'false'}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, isActive: event.target.value === 'true' }))
                  }
                  className={cn(selectClass, 'w-full', fieldIdle)}
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </div>

              <div>
                <span className={labelClass}>Featured product</span>
                <label
                  htmlFor="admin-featured"
                  className="flex h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-paper px-4 text-sm text-ink/75 transition-colors hover:border-line-strong"
                >
                  <input
                    id="admin-featured"
                    type="checkbox"
                    checked={Boolean(form.isFeatured)}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, isFeatured: event.target.checked }))
                    }
                    className="h-4 w-4 rounded border-line accent-bronze"
                  />
                  Show on homepage
                </label>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="admin-sizes" className={labelClass}>
                  Available sizes (comma separated)
                </label>
                <input
                  id="admin-sizes"
                  type="text"
                  placeholder="S, M, L"
                  {...fieldProps('sizes')}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="admin-colors" className={labelClass}>
                  Available colors (comma separated)
                </label>
                <input
                  id="admin-colors"
                  type="text"
                  placeholder="Black, White"
                  {...fieldProps('colors')}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="admin-tags" className={labelClass}>
                  Tags (comma separated, max 20)
                </label>
                <input
                  id="admin-tags"
                  type="text"
                  placeholder="Summer, Limited"
                  {...fieldProps('tags')}
                />
                {fieldErrors.tags ? (
                  <p className="mt-1.5 text-xs text-red-600">{fieldErrors.tags}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="admin-badge" className={labelClass}>
                  Badge
                </label>
                <select
                  id="admin-badge"
                  value={form.badge}
                  onChange={setFormField('badge')}
                  aria-invalid={Boolean(fieldErrors.badge)}
                  className={cn(
                    selectClass,
                    'w-full',
                    fieldErrors.badge ? fieldError : fieldIdle,
                  )}
                >
                  <option value="">None</option>
                  <option value="New">New</option>
                  <option value="Best Seller">Best Seller</option>
                  <option value="Sale">Sale</option>
                </select>
              </div>

              <div>
                <label htmlFor="admin-price" className={labelClass}>
                  Selling / discounted price (NPR) *
                </label>
                <input
                  id="admin-price"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="4990"
                  {...fieldProps('price')}
                />
                {fieldErrors.price ? (
                  <p className="mt-1.5 text-xs text-red-600">{fieldErrors.price}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="admin-compare" className={labelClass}>
                  Regular price / compare-at (NPR)
                </label>
                <input
                  id="admin-compare"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="6990 (optional)"
                  {...fieldProps('compareAtPrice')}
                />
                {fieldErrors.compareAtPrice ? (
                  <p className="mt-1.5 text-xs text-red-600">{fieldErrors.compareAtPrice}</p>
                ) : null}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="admin-stock" className={labelClass}>
                  Stock *
                </label>
                <input
                  id="admin-stock"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="25"
                  {...fieldProps('stock')}
                />
                {fieldErrors.stock ? (
                  <p className="mt-1.5 text-xs text-red-600">{fieldErrors.stock}</p>
                ) : null}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="admin-description" className={labelClass}>
                  Description *
                </label>
                <textarea
                  id="admin-description"
                  rows={4}
                  placeholder="Describe the product, materials, and fit…"
                  aria-invalid={Boolean(fieldErrors.description)}
                  value={form.description}
                  onChange={setFormField('description')}
                  className={cn(
                    'w-full rounded-xl border bg-paper px-3.5 py-3 text-sm text-ink shadow-[inset_0_1px_2px_rgba(22,19,15,0.03)] placeholder:text-muted/60 transition-all duration-200 focus:outline-none focus:ring-4',
                    fieldErrors.description ? fieldError : fieldIdle,
                  )}
                />
                {fieldErrors.description ? (
                  <p className="mt-1.5 text-xs text-red-600">{fieldErrors.description}</p>
                ) : null}
              </div>

              <div className="sm:col-span-2">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="block text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink/60">
                    {editingId ? 'Product images' : 'Upload product images'}
                  </span>
                  <span className="text-xs text-muted">
                    {existingImages.length + files.length}/{MAX_IMAGES} images
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    id="admin-images"
                    name="images"
                    type="file"
                    accept={ACCEPT_IMAGES_ATTR}
                    multiple
                    onChange={handleImageSelect}
                    disabled={saving || existingImages.length + files.length >= MAX_IMAGES}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor="admin-images"
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-ink-soft focus-within:outline-none focus-within:ring-2 focus-within:ring-bronze/40 peer-focus-visible:ring-2 peer-focus-visible:ring-bronze/40',
                      (saving || existingImages.length + files.length >= MAX_IMAGES) &&
                        'cursor-not-allowed opacity-50',
                    )}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Choose Images
                  </label>
                  <span className="text-xs text-muted">
                    JPG, JPEG, PNG or WebP · up to 5 MB each
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  Select multiple images at once (max {MAX_IMAGES} images). Star an image to choose
                  the primary one — previews appear below before you save.
                </p>

                {existingImages.length + files.length > 0 ? (
                  <div className="mt-4 space-y-4">
                    {existingImages.length > 0 ? (
                      <div>
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-muted">
                            Current images ({existingImages.length})
                          </span>
                          <span className="text-[0.68rem] text-muted">
                            Removals apply when you save
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
                          {existingImages.map((url) => {
                            const isPrimary =
                              effectivePrimary?.source === 'existing' &&
                              effectivePrimary.url === url
                            return (
                              <div
                                key={url}
                                className={cn(
                                  'group relative overflow-hidden rounded-xl border bg-canvas',
                                  isPrimary ? 'border-bronze ring-2 ring-bronze/30' : 'border-line',
                                )}
                              >
                                <img
                                  src={url}
                                  alt=""
                                  className="h-24 w-full object-cover"
                                  loading="lazy"
                                />
                                {isPrimary ? (
                                  <span className="absolute left-1.5 top-1.5 rounded-full bg-bronze px-2 py-0.5 text-[0.56rem] font-bold uppercase tracking-wide text-white shadow">
                                    Primary
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPrimarySelection({ source: 'existing', url })
                                    }
                                    aria-label="Set this existing image as primary"
                                    title="Set as primary"
                                    className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-ink/75 py-1.5 text-[0.62rem] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                                  >
                                    <Star className="h-3 w-3" aria-hidden="true" /> Primary
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => removeExistingImage(url)}
                                  aria-label="Remove this existing image"
                                  title="Remove image"
                                  className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white shadow transition-colors hover:bg-red-700"
                                >
                                  ×
                                </button>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    ) : null}

                    {imagePreviews.length > 0 ? (
                      <div>
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-muted">
                            New images to upload ({imagePreviews.length})
                          </span>
                          {uploadProgress > 0 && uploadProgress < 100 ? (
                            <span className="text-xs text-muted">{uploadProgress}%</span>
                          ) : null}
                        </div>
                        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
                          {imagePreviews.map((preview, index) => {
                            const isPrimary =
                              effectivePrimary?.source === 'new' &&
                              effectivePrimary.index === index
                            return (
                              <div
                                key={`${preview.url}-${index}`}
                                className={cn(
                                  'group relative overflow-hidden rounded-xl border bg-canvas',
                                  isPrimary ? 'border-bronze ring-2 ring-bronze/30' : 'border-line',
                                )}
                              >
                                <img
                                  src={preview.url}
                                  alt=""
                                  className="h-24 w-full object-cover"
                                  loading="lazy"
                                />
                                {isPrimary ? (
                                  <span className="absolute left-1.5 top-1.5 rounded-full bg-bronze px-2 py-0.5 text-[0.56rem] font-bold uppercase tracking-wide text-white shadow">
                                    Primary
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPrimarySelection({ source: 'new', index })
                                    }
                                    aria-label={`Set new image ${index + 1} as primary`}
                                    title="Set as primary"
                                    className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-ink/75 py-1.5 text-[0.62rem] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                                  >
                                    <Star className="h-3 w-3" aria-hidden="true" /> Primary
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => removeNewPreview(index)}
                                  aria-label={`Remove new image ${index + 1}`}
                                  title="Remove image"
                                  className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white shadow transition-colors hover:bg-red-700"
                                >
                                  ×
                                </button>
                              </div>
                            )
                          })}
                        </div>
                        {uploadProgress > 0 && uploadProgress < 100 ? (
                          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-line">
                            <div
                              className="h-full rounded-full bg-bronze transition-all duration-300"
                              style={{ width: `${uploadProgress}%` }}
                            />
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-3 rounded-2xl border border-dashed border-line bg-canvas/50 px-4 py-6 text-center text-xs leading-relaxed text-muted">
                    No images yet. Add up to {MAX_IMAGES} images — the starred (primary) image is
                    shown on storefront cards.
                  </p>
                )}

                {editingId && existingImages.length === 0 && files.length === 0 ? (
                  <p className="mt-2 text-xs text-amber-700">
                    Saving with no images will remove all current images from this product.
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-7 flex flex-wrap gap-3 border-t border-line pt-6">
              <Button type="submit" disabled={saving} aria-busy={saving}>
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Saving…
                  </>
                ) : editingId ? (
                  'Save Changes'
                ) : (
                  'Create Product'
                )}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : null}

        {/* Inventory controls */}
        <div className="mt-10 border-t border-line pt-10">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <label htmlFor="admin-search" className="sr-only">
                Search products
              </label>
              <input
                id="admin-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search inventory by name or SKU…"
                className={cn(fieldBase, 'pl-10 pr-3', fieldIdle)}
              />
            </div>
            <label htmlFor="admin-category-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="admin-category-filter"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className={cn(selectClass, 'w-full lg:w-auto')}
            >
              <option value="all">All categories</option>
              {CATEGORIES.map((category) => (
                <option key={category.key} value={category.key}>
                  {category.label}
                </option>
              ))}
            </select>
            <label htmlFor="admin-status-filter" className="sr-only">
              Filter by status
            </label>
            <select
              id="admin-status-filter"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={cn(selectClass, 'w-full lg:w-auto')}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            {hasActiveFilters ? (
              <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : null}
          </div>

          {!loading ? (
            <p className="mt-3 text-xs text-muted">
              Showing {filteredProducts.length} of {products.length}{' '}
              {products.length === 1 ? 'product' : 'products'}
              {hasActiveFilters ? ' (filtered)' : ''}
            </p>
          ) : null}
        </div>

        <div className="mt-6">
          {loading ? (
            <div className="flex justify-center py-16">
              <LoadingSpinner showLabel label="Loading inventory…" />
            </div>
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No products match"
              description="Try a different search or category, or add a new product."
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={openCreateForm}>
                    <Plus className="h-4 w-4" aria-hidden="true" /> Add New Product
                  </Button>
                )
              }
            />
          ) : (
            <div className="overflow-hidden rounded-[1.75rem] border border-line bg-paper shadow-soft">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px] text-left">
                  <thead>
                    <tr className={tableHeadRow}>
                      <th className={thClass}>Product</th>
                      <th className={thClass}>Category</th>
                      <th className={thClass}>Price</th>
                      <th className={thClass}>Stock</th>
                      <th className={thClass}>Status</th>
                      <th className={thClass}>Sold</th>
                      <th className="px-4 py-3.5 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredProducts.map((product) => {
                      const productImages = product.images ?? []
                      const atImageLimit = productImages.length >= MAX_IMAGES
                      const addingImages = imageAddBusyId === product.id
                      return (
                        <tr
                          key={product.id}
                          className="align-top transition-colors hover:bg-cream/50"
                        >
                          <td className="px-4 py-4">
                            <div className="flex items-start gap-3.5">
                              {product.image ? (
                                <img
                                  src={product.image}
                                  alt={product.name}
                                  className="h-14 w-12 shrink-0 rounded-xl border border-line object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <span className="flex h-14 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-canvas text-[0.58rem] text-muted">
                                  No img
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-ink">{product.name}</p>
                                <p className="mt-0.5 text-xs text-muted">
                                  Added {formatDate(product.createdAt)}
                                  {product.sku ? ` · SKU ${product.sku}` : ''}
                                </p>
                                {productImages.length > 1 ? (
                                  <div className="mt-2 flex flex-wrap gap-1.5">
                                    {productImages.map((src, index) => {
                                      const isPrimary = product.primaryImage === src
                                      const busyKey = `${product.id}:${src}`
                                      return (
                                        <span
                                          key={`${src}-${index}`}
                                          className={cn(
                                            'group relative inline-flex h-9 w-9 overflow-hidden rounded-lg border',
                                            isPrimary
                                              ? 'border-bronze ring-1 ring-bronze/40'
                                              : 'border-line',
                                          )}
                                          title={isPrimary ? 'Primary image' : 'Set as primary image'}
                                        >
                                          <img
                                            src={src}
                                            alt=""
                                            className="h-full w-full object-cover"
                                            loading="lazy"
                                          />
                                          {!isPrimary ? (
                                            <button
                                              type="button"
                                              aria-label={`Set ${product.name} image ${index + 1} as primary`}
                                              title="Set as primary"
                                              onClick={() =>
                                                handleSetPrimaryProductImage(product, src)
                                              }
                                              disabled={
                                                imageBusyId !== null && imageBusyId === busyKey
                                              }
                                              className="absolute inset-0 flex items-center justify-center bg-ink/55 text-[0.68rem] font-semibold text-white opacity-0 transition-opacity hover:opacity-100 focus:opacity-100 group-hover:opacity-100"
                                            >
                                              ★
                                            </button>
                                          ) : null}
                                          <button
                                            type="button"
                                            aria-label={`Remove image ${index + 1} from ${product.name}`}
                                            title="Remove image"
                                            onClick={() => handleRemoveProductImage(product, src)}
                                            disabled={imageBusyId === busyKey}
                                            className="absolute right-0 top-0 z-10 flex h-4 w-4 items-center justify-center rounded-bl-md bg-red-600 text-[0.65rem] font-bold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                                          >
                                            ×
                                          </button>
                                        </span>
                                      )
                                    })}
                                  </div>
                                ) : null}
                                {productImages.length > 0 && productImages.length <= 1 ? (
                                  <p className="mt-1.5 text-[0.68rem] text-muted">
                                    {productImages.length} image
                                  </p>
                                ) : null}
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                  {!atImageLimit ? (
                                    <label
                                      className={cn(
                                        'inline-flex cursor-pointer items-center gap-1 rounded-full border border-line bg-paper px-2.5 py-1 text-[0.68rem] font-semibold text-ink/70 transition-colors hover:border-bronze/50 hover:bg-bronze-soft/40 hover:text-bronze-dark',
                                        addingImages && 'pointer-events-none opacity-60',
                                      )}
                                      title="Add more images to this product"
                                    >
                                      {addingImages ? (
                                        <>
                                          <Loader2
                                            className="h-3 w-3 animate-spin"
                                            aria-hidden="true"
                                          />
                                          Uploading…
                                        </>
                                      ) : (
                                        <>＋ Add image</>
                                      )}
                                      <input
                                        type="file"
                                        accept={ACCEPT_IMAGES_ATTR}
                                        multiple
                                        className="sr-only"
                                        disabled={addingImages}
                                        onChange={(event) =>
                                          handleAddProductImages(product, event)
                                        }
                                      />
                                    </label>
                                  ) : (
                                    <span className="text-[0.68rem] text-muted">
                                      {MAX_IMAGES}/{MAX_IMAGES} images
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4 text-sm text-ink/70">{product.category}</td>
                          <td className="px-4 py-4 text-sm text-ink">
                            {formatPrice(product.price, 'NPR')}
                            {product.compareAtPrice ? (
                              <span className="ml-1.5 block text-xs text-muted line-through sm:inline">
                                {formatPrice(product.compareAtPrice, 'NPR')}
                              </span>
                            ) : null}
                          </td>
                          <td className="px-4 py-4">
                            <span
                              className={cn(
                                'inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[0.68rem] font-semibold',
                                product.stock === 0
                                  ? 'bg-red-50 text-red-700'
                                  : product.stock <= 5
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-emerald-50 text-emerald-700',
                              )}
                            >
                              {product.stock === 0 ? 'Out of stock' : `${product.stock} in stock`}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[0.68rem] font-semibold',
                                product.isActive === false
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-emerald-50 text-emerald-700',
                              )}
                            >
                              <span
                                className={cn(
                                  'h-1.5 w-1.5 rounded-full',
                                  product.isActive === false ? 'bg-red-500' : 'bg-emerald-500',
                                )}
                                aria-hidden="true"
                              />
                              {product.isActive === false ? 'Inactive' : 'Active'}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-sm text-ink/70">{product.soldCount}</td>
                          <td className="px-4 py-4">
                            {confirmDeleteId === product.id ? (
                              <div className="flex flex-wrap items-center justify-end gap-2">
                                <span className="text-xs font-medium text-red-700">
                                  Delete this product?
                                </span>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  onClick={() => handleDelete(product)}
                                  disabled={deletingId === product.id}
                                >
                                  {deletingId === product.id ? 'Deleting…' : 'Confirm'}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  No
                                </Button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-end gap-1">
                                {stockEditId === product.id ? (
                                  <span className="flex items-center gap-1.5">
                                    <input
                                      type="number"
                                      min="0"
                                      step="1"
                                      value={stockEditValue}
                                      onChange={(event) => setStockEditValue(event.target.value)}
                                      aria-label={`Update stock for ${product.name}`}
                                      className="h-9 w-20 rounded-xl border border-line bg-paper px-2.5 text-sm text-ink focus:border-bronze focus:outline-none focus:ring-4 focus:ring-bronze/15"
                                    />
                                    <Button
                                      size="sm"
                                      variant="bronze"
                                      onClick={() => saveStockEdit(product)}
                                    >
                                      Save
                                    </Button>
                                    <Button size="sm" variant="ghost" onClick={cancelStockEdit}>
                                      Cancel
                                    </Button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => startStockEdit(product)}
                                    aria-label={`Update stock for ${product.name}`}
                                    title="Update stock"
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink/70 transition-colors hover:bg-cream hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/50"
                                  >
                                    <Package className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => toggleActive(product)}
                                  aria-label={
                                    product.isActive !== false
                                      ? `Deactivate ${product.name}`
                                      : `Activate ${product.name}`
                                  }
                                  title={
                                    product.isActive !== false
                                      ? 'Deactivate (hide from storefront)'
                                      : 'Activate (show on storefront)'
                                  }
                                  className={cn(
                                    'inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/50',
                                    product.isActive !== false
                                      ? 'text-ink/70 hover:text-ink'
                                      : 'text-amber-600 hover:text-amber-700',
                                  )}
                                >
                                  {product.isActive !== false ? (
                                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                                  ) : (
                                    <Eye className="h-4 w-4" aria-hidden="true" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditForm(product)}
                                  aria-label={`Edit ${product.name}`}
                                  title="Edit product"
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink/70 transition-colors hover:bg-cream hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/50"
                                >
                                  <Pencil className="h-4 w-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(product.id)}
                                  aria-label={`Delete ${product.name}`}
                                  title="Delete product"
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

      {/* Order Management */}
      <div className="mt-16 border-t border-line pt-14">
        <PanelHeading
          eyebrow="Fulfilment"
          title="Order Management"
          description="View all customer orders, search by order ID or customer, filter by status, and update delivery progress."
        />

        {orderError ? (
          <div className="mt-6">
            <ErrorMessage title="Order update failed" message={orderError} />
          </div>
        ) : null}

        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
          {orderStatCards.map((card) => {
            const active = orderStatusFilter === card.key
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => {
                  setOrderStatusFilter(card.key)
                  setOrderPage(1)
                }}
                aria-pressed={active}
                className={cn(
                  'rounded-2xl border px-4 py-3.5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/50',
                  active
                    ? 'border-bronze bg-bronze-soft/60 shadow-[0_10px_24px_-18px_rgba(176,133,76,0.9)]'
                    : 'border-line bg-paper hover:border-ink/25 hover:shadow-soft',
                )}
              >
                <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-muted">
                  {card.label}
                </span>
                <span className="mt-1.5 block font-display text-2xl text-ink">
                  {orderStats ? card.value : '—'}
                </span>
              </button>
            )
          })}
        </div>

        <div className="mt-8">
          {orderLoading && orders.length === 0 ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner showLabel label="Loading orders…" />
            </div>
          ) : orderTotal === 0 && !hasOrderFilters ? (
            <EmptyState
              icon={ShoppingBag}
              title="No orders yet"
              description="Orders placed by customers will appear here."
            />
          ) : (
            <>
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div className="relative w-full xl:max-w-sm">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(event) => setOrderSearch(event.target.value)}
                    placeholder="Search order ID, customer name, email or phone"
                    aria-label="Search orders"
                    className={cn(fieldBase, 'pl-10 pr-3', fieldIdle)}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="admin-order-status-filter"
                    className="text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-muted"
                  >
                    Status
                  </label>
                  <select
                    id="admin-order-status-filter"
                    value={orderStatusFilter}
                    onChange={(event) => {
                      setOrderStatusFilter(event.target.value)
                      setOrderPage(1)
                    }}
                    className={selectClass}
                  >
                    <option value="all">All statuses</option>
                    {ORDER_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {statusLabel(status)}
                      </option>
                    ))}
                  </select>
                  <label
                    htmlFor="admin-order-sort"
                    className="ml-1 text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-muted"
                  >
                    Sort
                  </label>
                  <select
                    id="admin-order-sort"
                    value={orderSort}
                    onChange={(event) => {
                      setOrderSort(event.target.value)
                      setOrderPage(1)
                    }}
                    className={selectClass}
                  >
                    {ORDER_SORT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      loadOrders()
                      loadOrderStats()
                    }}
                    disabled={orderLoading}
                    className="inline-flex h-12 items-center gap-1.5 rounded-full border border-line bg-paper px-4 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink/70 transition-colors hover:border-ink/40 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/50 disabled:opacity-60"
                  >
                    <RefreshCw
                      className={cn('h-3.5 w-3.5', orderLoading && 'animate-spin')}
                      aria-hidden="true"
                    />
                    Refresh
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <p>
                  {orderTotal === 0
                    ? 'No orders match the current filters.'
                    : `Showing ${(orderPage - 1) * orderLimit + 1}–${Math.min(
                        orderPage * orderLimit,
                        orderTotal,
                      )} of ${orderTotal} ${orderTotal === 1 ? 'order' : 'orders'}`}
                </p>
                {hasOrderFilters ? (
                  <button
                    type="button"
                    onClick={clearOrderFilters}
                    className="font-semibold text-bronze-dark underline-offset-4 hover:underline"
                  >
                    Clear filters
                  </button>
                ) : null}
              </div>

              {orderTotal === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    icon={Search}
                    title="No matching orders"
                    description="No orders match your search or status filter. Try a different query."
                    action={
                      <Button variant="secondary" onClick={clearOrderFilters}>
                        Clear filters
                      </Button>
                    }
                  />
                </div>
              ) : (
                <div className="mt-4 overflow-hidden rounded-[1.75rem] border border-line bg-paper shadow-soft">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1220px] text-left">
                      <thead>
                        <tr className={tableHeadRow}>
                          <th className={thClass}>Order ID</th>
                          <th className={thClass}>Customer Name</th>
                          <th className={thClass}>Customer Email</th>
                          <th className={thClass}>Phone</th>
                          <th className={thClass}>Order Date</th>
                          <th className="px-4 py-3.5 text-center font-semibold">Products</th>
                          <th className="px-4 py-3.5 text-right font-semibold">Total Amount</th>
                          <th className={thClass}>Payment Method</th>
                          <th className={thClass}>Order Status</th>
                          <th className={thClass}>Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {orders.map((order) => {
                          const busy = updatingOrderId === order._id
                          const customerName =
                            order.customerDetails?.name ??
                            order.shippingAddress?.name ??
                            order.user?.name ??
                            '—'
                          const customerEmail =
                            order.customerDetails?.email ??
                            order.shippingAddress?.email ??
                            order.user?.email ??
                            '—'
                          const customerPhone =
                            order.customerDetails?.phone ?? order.shippingAddress?.phone ?? '—'
                          const productCount = (order.items ?? []).reduce(
                            (sum, item) => sum + (Number(item.quantity) || 0),
                            0,
                          )
                          const displayId = orderDisplayId(order)
                          return (
                            <tr
                              key={order._id}
                              className="align-top transition-colors hover:bg-cream/50"
                            >
                              <td className="px-4 py-4 text-sm">
                                <span className="block break-all font-mono text-xs font-semibold text-ink">
                                  {displayId}
                                </span>
                                <span className="mt-0.5 block font-mono text-[0.62rem] text-muted/80">
                                  {order._id}
                                </span>
                              </td>
                              <td className="px-4 py-4 text-sm font-medium text-ink">
                                {customerName}
                              </td>
                              <td className="max-w-[200px] break-all px-4 py-4 text-sm text-ink/70">
                                {customerEmail}
                              </td>
                              <td className="whitespace-nowrap px-4 py-4 text-sm text-ink/70">
                                {customerPhone}
                              </td>
                              <td className="whitespace-nowrap px-4 py-4 text-sm text-ink/70">
                                {formatOrderDateTime(order.createdAt)}
                              </td>
                              <td className="px-4 py-4 text-center text-sm text-ink/70">
                                <span className="font-semibold text-ink">{productCount}</span>
                                <span className="block text-[0.68rem] text-muted">
                                  {(order.items ?? []).length}{' '}
                                  {(order.items ?? []).length === 1 ? 'line' : 'lines'}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-4 text-right text-sm font-semibold text-ink">
                                {formatPrice(order.total, 'NPR')}
                              </td>
                              <td className="px-4 py-4 text-xs text-ink/70">
                                {paymentMethodLabel(order.paymentMethod)}
                                <span
                                  className={cn(
                                    'mt-1 block w-fit rounded-full px-2 py-0.5 text-[0.62rem] font-semibold uppercase tracking-wider',
                                    PAYMENT_STATUS_STYLES[order.paymentStatus ?? 'pending'] ??
                                      PAYMENT_STATUS_STYLES.pending,
                                  )}
                                >
                                  {paymentStatusLabel(order.paymentStatus)}
                                </span>
                              </td>
                              <td className="px-4 py-4">
                                <span
                                  className={cn(
                                    'mb-1.5 inline-flex rounded-full px-2.5 py-0.5 text-[0.62rem] font-semibold uppercase tracking-wider',
                                    STATUS_STYLES[order.status] ?? STATUS_STYLES.pending,
                                  )}
                                >
                                  {statusLabel(order.status)}
                                </span>
                                <label className="sr-only" htmlFor={`status-${order._id}`}>
                                  Change status for order {displayId}
                                </label>
                                <select
                                  id={`status-${order._id}`}
                                  value={order.status}
                                  onChange={(event) =>
                                    requestOrderStatus(order, event.target.value)
                                  }
                                  disabled={busy}
                                  title="Change order status"
                                  className={cn(selectSmClass, 'block w-full min-w-[170px]')}
                                >
                                  {ORDER_STATUSES.map((status) => (
                                    <option key={status} value={status}>
                                      {status === order.status
                                        ? `${statusLabel(status)} (current)`
                                        : statusLabel(status)}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-4 py-4">
                                <div className="flex flex-col gap-2">
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => openOrderDetails(order)}
                                    aria-label={`View details for order ${displayId}`}
                                  >
                                    <Eye className="h-3.5 w-3.5" aria-hidden="true" /> View Details
                                  </Button>
                                  {order.status === 'pending' ? (
                                    <Button
                                      type="button"
                                      size="sm"
                                      onClick={() => requestOrderStatus(order, 'confirmed')}
                                      disabled={busy}
                                      aria-label={`Confirm order ${displayId}`}
                                    >
                                      {busy ? (
                                        <Loader2
                                          className="h-3.5 w-3.5 animate-spin"
                                          aria-hidden="true"
                                        />
                                      ) : (
                                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                      )}
                                      Confirm
                                    </Button>
                                  ) : null}
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {orderTotal > 0 ? (
                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <label
                      htmlFor="admin-order-page-size"
                      className="font-semibold uppercase tracking-[0.12em]"
                    >
                      Rows per page
                    </label>
                    <select
                      id="admin-order-page-size"
                      value={orderLimit}
                      onChange={(event) => {
                        setOrderLimit(Number(event.target.value))
                        setOrderPage(1)
                      }}
                      className={selectSmClass}
                    >
                      {ORDER_PAGE_SIZES.map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                  </div>
                  <nav className="flex items-center gap-1.5" aria-label="Order pages">
                    <button
                      type="button"
                      onClick={() => setOrderPage((page) => Math.max(1, page - 1))}
                      disabled={orderPage <= 1 || orderLoading}
                      aria-label="Previous page"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-paper text-ink/70 transition-colors hover:border-ink/40 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/50 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {orderPageNumbers.map((page) => (
                      <button
                        key={page}
                        type="button"
                        onClick={() => setOrderPage(page)}
                        disabled={orderLoading}
                        aria-current={page === orderPage ? 'page' : undefined}
                        className={cn(
                          'inline-flex h-9 min-w-9 items-center justify-center rounded-xl border px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/50 disabled:opacity-60',
                          page === orderPage
                            ? 'border-bronze bg-bronze text-white'
                            : 'border-line bg-paper text-ink/70 hover:border-ink/40 hover:text-ink',
                        )}
                      >
                        {page}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setOrderPage((page) => Math.min(orderPages, page + 1))}
                      disabled={orderPage >= orderPages || orderLoading}
                      aria-label="Next page"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-paper text-ink/70 transition-colors hover:border-ink/40 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/50 disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </nav>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>


        {viewOrder ? (
          <div
            className="animate-fade-in fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/50 p-4 py-10 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-modal-title"
          >
            <div className="animate-scale-in relative w-full max-w-3xl rounded-[1.75rem] border border-line bg-paper p-6 shadow-lift sm:p-8">
              <button
                type="button"
                onClick={() => setViewOrder(null)}
                aria-label="Close order details"
                className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-paper text-muted transition-colors hover:border-ink/30 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>

              <div className="flex flex-wrap items-start justify-between gap-3 pr-12">
                <div>
                  <span className="eyebrow">Order details</span>
                  <h2
                    id="order-modal-title"
                    className="mt-2.5 break-all font-display text-2xl tracking-tight text-ink sm:text-3xl"
                  >
                    Order {orderDisplayId(viewOrder)}
                  </h2>
                  <p className="mt-1.5 text-xs text-muted">
                    Placed {formatOrderDateTime(viewOrder.createdAt)}
                    {viewOrderLoading ? ' · Loading full details…' : ''}
                  </p>
                  <p className="mt-0.5 break-all font-mono text-[0.68rem] text-muted/80">
                    {viewOrder._id}
                  </p>
                </div>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.68rem] font-semibold uppercase tracking-wider',
                    STATUS_STYLES[viewOrder.status] ?? STATUS_STYLES.pending,
                  )}
                >
                  {viewOrder.status === 'delivered' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : null}
                  {viewOrder.status === 'cancelled' ? (
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : null}
                  {statusLabel(viewOrder.status)}
                </span>
              </div>

              <div className="mt-7 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-line bg-cream/60 p-5 text-sm">
                  <p className="text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-muted">
                    Customer details
                  </p>
                  <p className="mt-2 font-medium text-ink">
                    {viewOrder.customerDetails?.name ??
                      viewOrder.user?.name ??
                      viewOrder.shippingAddress?.name ??
                      '—'}
                  </p>
                  <p className="break-all text-xs text-muted">
                    {viewOrder.customerDetails?.email ??
                      viewOrder.user?.email ??
                      viewOrder.shippingAddress?.email ??
                      ''}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted">
                    Phone:{' '}
                    <span className="font-medium text-ink/80">
                      {viewOrder.customerDetails?.phone ??
                        viewOrder.shippingAddress?.phone ??
                        '—'}
                    </span>
                    {viewOrder.customerDetails?.altPhone ??
                    viewOrder.shippingAddress?.altPhone ? (
                      <span className="block">
                        Alternative phone:{' '}
                        {viewOrder.customerDetails?.altPhone ??
                          viewOrder.shippingAddress?.altPhone}
                      </span>
                    ) : null}
                  </p>
                  {viewOrder.shippingAddress ? (
                    <div className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-ink/75">
                      <span className="block font-semibold uppercase tracking-[0.12em] text-muted">
                        Shipping address
                      </span>
                      <span className="mt-1 block">{viewOrder.shippingAddress.address}</span>
                      <span className="block">
                        {[
                          viewOrder.shippingAddress.city,
                          viewOrder.shippingAddress.district,
                          viewOrder.shippingAddress.province,
                          viewOrder.shippingAddress.country || 'Nepal',
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </span>
                      {viewOrder.shippingAddress.landmark ? (
                        <span className="mt-1 block text-muted">
                          Landmark: {viewOrder.shippingAddress.landmark}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                  {viewOrder.shippingAddress?.instructions ? (
                    <p className="mt-2 rounded-xl bg-paper px-3 py-2 text-xs leading-relaxed text-ink/75">
                      <span className="block font-semibold text-ink/70">
                        Delivery instructions
                      </span>
                      {viewOrder.shippingAddress.instructions}
                    </p>
                  ) : null}
                </div>

                <div className="rounded-2xl border border-line bg-cream/60 p-5 text-sm">
                  <p className="text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-muted">
                    Payment &amp; status
                  </p>
                  <p className="mt-2 font-medium text-ink">
                    {paymentMethodLabel(viewOrder.paymentMethod)}
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-xs text-muted">
                    Payment:
                    <span
                      className={cn(
                        'inline-flex rounded-full px-2 py-0.5 text-[0.62rem] font-semibold uppercase tracking-wider',
                        PAYMENT_STATUS_STYLES[viewOrder.paymentStatus ?? 'pending'] ??
                          PAYMENT_STATUS_STYLES.pending,
                      )}
                    >
                      {paymentStatusLabel(viewOrder.paymentStatus)}
                    </span>
                  </p>

                  <label
                    htmlFor="order-modal-note"
                    className="mt-4 block text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-muted"
                  >
                    Status note{' '}
                    <span className="font-normal normal-case tracking-normal">(optional)</span>
                  </label>
                  <textarea
                    id="order-modal-note"
                    rows={2}
                    maxLength={500}
                    value={statusNote}
                    onChange={(event) => setStatusNote(event.target.value)}
                    placeholder="Optional note shown in the order history"
                    disabled={updatingOrderId === viewOrder._id}
                    className="mt-1.5 w-full resize-y rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-ink shadow-[inset_0_1px_2px_rgba(22,19,15,0.03)] placeholder:text-muted/60 transition-all duration-200 focus:border-bronze focus:outline-none focus:ring-4 focus:ring-bronze/15 disabled:opacity-60"
                  />
                  <div className="mt-3 flex flex-wrap gap-2">
                    {viewOrderStatusOptions.map((status) => {
                      const busy = updatingOrderId === viewOrder._id
                      const isCancel = status === 'cancelled'
                      return (
                        <Button
                          key={status}
                          type="button"
                          size="sm"
                          variant={isCancel ? 'danger' : 'primary'}
                          onClick={() => requestOrderStatus(viewOrder, status, statusNote)}
                          disabled={busy}
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : isCancel ? (
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {ORDER_STATUS_ACTIONS[status] ?? `Mark as ${statusLabel(status)}`}
                        </Button>
                      )
                    })}
                  </div>
                  {updatingOrderId === viewOrder._id ? (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Updating
                      status…
                    </p>
                  ) : (
                    <p className="mt-2 text-[0.7rem] leading-relaxed text-muted">
                      {viewOrder.status === 'cancelled'
                        ? 'This order is cancelled. Choosing any other status reopens it and reserves its items from stock again.'
                        : 'All statuses are available. Cancelling returns items to stock. Changes are saved to MongoDB and appear automatically in the customer’s My Orders page.'}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 overflow-hidden rounded-2xl border border-line">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-line bg-cream/70 text-[0.64rem] uppercase tracking-[0.14em] text-muted">
                        <th className="px-4 py-3 font-semibold">Product</th>
                        <th className="px-4 py-3 text-center font-semibold">Qty</th>
                        <th className="px-4 py-3 text-right font-semibold">Unit price</th>
                        <th className="px-4 py-3 text-right font-semibold">Line total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {(viewOrder.items ?? []).map((item, index) => (
                        <tr key={`${item.product}-${index}`}>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              {item.image ? (
                                <img
                                  src={item.image}
                                  alt=""
                                  className="h-11 w-10 shrink-0 rounded-lg border border-line object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <span className="flex h-11 w-10 shrink-0 items-center justify-center rounded-lg bg-canvas">
                                  <Package className="h-4 w-4 text-muted" aria-hidden="true" />
                                </span>
                              )}
                              <div className="min-w-0">
                                <span className="block font-medium text-ink">{item.name}</span>
                                {item.selectedSize || item.selectedColor ? (
                                  <span className="block text-xs text-muted">
                                    {[
                                      item.selectedSize ? `Size: ${item.selectedSize}` : '',
                                      item.selectedColor ? `Colour: ${item.selectedColor}` : '',
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center text-ink/70">{item.quantity}</td>
                          <td className="px-4 py-3 text-right text-ink/70">
                            {formatPrice(item.price, 'NPR')}
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-ink">
                            {formatPrice(item.price * item.quantity, 'NPR')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <dl className="space-y-2 border-t border-line bg-cream/40 p-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted">Subtotal</dt>
                    <dd className="font-medium text-ink">
                      {formatPrice(viewOrder.subtotal, 'NPR')}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">Shipping cost</dt>
                    <dd className="font-medium text-ink">
                      {Number(viewOrder.shippingFee ?? viewOrder.shippingCost) === 0
                        ? 'Free'
                        : formatPrice(viewOrder.shippingFee ?? viewOrder.shippingCost, 'NPR')}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">Discount</dt>
                    <dd className="font-medium text-ink">
                      {Number(viewOrder.discount) > 0
                        ? `− ${formatPrice(viewOrder.discount, 'NPR')}`
                        : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-line pt-2 text-base">
                    <dt className="font-semibold text-ink">Grand Total</dt>
                    <dd className="font-semibold text-ink">
                      {formatPrice(viewOrder.total ?? viewOrder.totalAmount, 'NPR')}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 rounded-2xl border border-line bg-cream/40 p-5">
                <p className="text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-muted">
                  Status history
                </p>
                <ol className="mt-3 space-y-3">
                  {getStatusHistory(viewOrder).map((entry, index) => (
                    <li
                      key={`${entry.status}-${index}`}
                      className="flex items-start gap-3 text-sm"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full',
                          entry.status === 'cancelled' ? 'bg-red-500' : 'bg-bronze',
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                          <p className="font-medium text-ink">{statusLabel(entry.status)}</p>
                          <p className="text-xs text-muted">
                            {formatOrderDateTime(entry.updatedAt)}
                          </p>
                        </div>
                        <p className="text-xs leading-relaxed text-muted">
                          Updated by {updatedByLabel(entry.updatedBy)}
                          {entry.note ? ` · ${entry.note}` : ''}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-6 flex justify-end border-t border-line pt-5">
                <Button type="button" variant="secondary" onClick={() => setViewOrder(null)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {pendingStatus ? (
          <div
            className="animate-fade-in fixed inset-0 z-[60] flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="order-confirm-title"
            aria-describedby="order-confirm-description"
          >
            <div className="animate-scale-in w-full max-w-md rounded-[1.75rem] border border-line bg-paper p-6 shadow-lift sm:p-7">
              <h2
                id="order-confirm-title"
                className="font-display text-2xl tracking-tight text-ink"
              >
                Change order status?
              </h2>
              <p
                id="order-confirm-description"
                className="mt-2.5 text-sm leading-relaxed text-ink/75"
              >
                {pendingStatus.status === 'cancelled'
                  ? `Cancel order ${orderDisplayId(pendingStatus.order)}? Its items will be returned to stock${
                      pendingStatus.order.paymentStatus === 'paid'
                        ? ' and the payment marked as refunded'
                        : ''
                    }.`
                  : pendingStatus.order.status === 'cancelled'
                    ? `Reopen order ${orderDisplayId(pendingStatus.order)} and set it to ${statusLabel(pendingStatus.status)}? Its items will be reserved from stock again; if there is not enough stock the change will be rejected.`
                    : pendingStatus.status === 'delivered'
                      ? `Mark order ${orderDisplayId(pendingStatus.order)} as delivered? For Cash on Delivery, payment will be recorded as paid.`
                      : pendingStatus.status === 'out_for_delivery'
                        ? `Mark order ${orderDisplayId(pendingStatus.order)} as out for delivery? The customer will see that their parcel is on the way.`
                        : pendingStatus.status === 'shipped'
                          ? `Mark order ${orderDisplayId(pendingStatus.order)} as shipped? The customer will see the updated delivery progress.`
                          : `Change order ${orderDisplayId(pendingStatus.order)} from ${statusLabel(pendingStatus.order.status)} to ${statusLabel(pendingStatus.status)}?`}
              </p>
              <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-line pt-5">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setPendingStatus(null)}
                  disabled={updatingOrderId === pendingStatus.order._id}
                >
                  Keep as {statusLabel(pendingStatus.order.status)}
                </Button>
                <Button
                  type="button"
                  onClick={() =>
                    applyOrderStatus(
                      pendingStatus.order,
                      pendingStatus.status,
                      pendingStatus.note,
                    )
                  }
                  disabled={updatingOrderId === pendingStatus.order._id}
                >
                  {updatingOrderId === pendingStatus.order._id ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Updating…
                    </>
                  ) : (
                    ORDER_STATUS_ACTIONS[pendingStatus.status] ??
                    `Confirm ${statusLabel(pendingStatus.status)}`
                  )}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </Container>
    </div>
  )
}

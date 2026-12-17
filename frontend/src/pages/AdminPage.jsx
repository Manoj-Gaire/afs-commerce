import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Package,
  Pencil,
  Plus,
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
import { getAllOrders, updateOrderStatus } from '../services/orderService'
import {
  ORDER_STATUSES,
  PAYMENT_STATUS_STYLES,
  STATUS_STYLES,
  formatOrderDateTime,
  getNextOrderStatuses,
  paymentStatusLabel,
  shortOrderId,
  statusLabel,
} from '../lib/orders'

const STATUSES_NEEDING_CONFIRMATION = ['shipped', 'delivered', 'cancelled']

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

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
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
  const [orderStatusFilter, setOrderStatusFilter] = useState('all')
  const [viewOrder, setViewOrder] = useState(null)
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

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [productList, orderList] = await Promise.all([
        getProducts({ limit: 100, includeInactive: true }),
        getAllOrders().catch(() => []),
      ])
      setProducts(productList)
      setOrders(orderList)
    } catch (loadError) {
      setError(loadError?.message || 'Unable to load the admin dashboard.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAdmin) loadAll()
    else setLoading(false)
  }, [isAdmin, loadAll])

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
      { label: 'Orders', value: orders.length },
    ],
    [products, orders],
  )

  // Most recently added products (for the "Recent products" requirement).
  const recentProducts = useMemo(() => {
    const sorted = [...products].sort(
      (a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0),
    )
    return sorted.slice(0, 5)
  }, [products])

  const filteredOrders = useMemo(() => {
    const query = orderSearch.trim().toLowerCase()
    return orders.filter((order) => {
      if (orderStatusFilter !== 'all' && order.status !== orderStatusFilter) return false
      if (!query) return true
      const haystack = [
        String(order._id ?? ''),
        order.user?.name,
        order.user?.email,
        order.shippingAddress?.name,
        order.shippingAddress?.email,
        order.shippingAddress?.phone,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })
  }, [orders, orderSearch, orderStatusFilter])

  if (!isAdmin) {
    return (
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

  const applyOrderStatus = async (order, status) => {
    setUpdatingOrderId(order._id)
    setOrderError('')
    try {
      const updated = await updateOrderStatus(order._id, status)
      const nextStatus = updated?.status ?? status
      const mergeOrder = (item) =>
        item._id === order._id ? { ...item, ...(updated ?? {}), status: nextStatus } : item
      if (updated) {
        setOrders((prev) => prev.map(mergeOrder))
        setViewOrder((prev) => (prev && prev._id === order._id ? { ...prev, ...updated, status: nextStatus } : prev))
      } else {
        setOrders((prev) => prev.map((item) => (item._id === order._id ? { ...item, status: nextStatus } : item)))
      }
      setPendingStatus(null)
      setNotice(`Order #${shortOrderId(order._id)} marked as ${statusLabel(nextStatus)}.`)
      if (nextStatus === 'cancelled') {
        // Cancelling returns items to stock, so refresh products too.
        await loadAll()
      }
    } catch (statusError) {
      setPendingStatus(null)
      setOrderError(statusError?.message || 'Unable to update this order.')
    } finally {
      setUpdatingOrderId(null)
    }
  }

  const requestOrderStatus = (order, status) => {
    if (!order || !getNextOrderStatuses(order.status).includes(status)) return
    setOrderError('')
    if (STATUSES_NEEDING_CONFIRMATION.includes(status)) {
      setPendingStatus({ order, status })
      return
    }
    applyOrderStatus(order, status)
  }

  const viewOrderNextStatuses = viewOrder ? getNextOrderStatuses(viewOrder.status) : []
  const viewOrderTerminal = Boolean(viewOrder) && viewOrderNextStatuses.length === 0

  const fieldProps = (field) => ({
    value: form[field],
    onChange: setFormField(field),
    'aria-invalid': Boolean(fieldErrors[field]),
    className: cn(fieldBase, 'px-3', fieldErrors[field] ? fieldError : fieldIdle),
  })

  return (
    <Container className="py-12 sm:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeading
          eyebrow="Administration"
          title="Admin Dashboard"
          description="Manage products, stock, images, and orders."
        />
        <Button onClick={openCreateForm}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Add New Product
        </Button>
      </div>

      {notice ? (
        <SuccessMessage className="mt-8" title="Done" message={notice} />
      ) : null}
      {error ? (
        <div className="mt-8">
          <ErrorMessage title="Something went wrong" message={error} onRetry={loadAll} />
        </div>
      ) : null}

      <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-line bg-paper p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
              {stat.label}
            </p>
            <p className="mt-1 font-display text-3xl text-ink">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-10">
        <SectionHeading
          eyebrow="Administration"
          title="Recent products"
          description="The five most recently added products."
        />
        {recentProducts.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products yet"
            description="Add a product to see the most recent ones here."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line bg-paper">
            <table className="w-full min-w-[640px] text-left">
              <thead>
                <tr className="border-b border-line bg-canvas/60 text-xs uppercase tracking-wider text-muted">
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Price</th>
                  <th className="px-4 py-3 font-semibold">Stock</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {recentProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-ink/[0.02]">
                    <td className="px-4 py-3 text-sm font-medium text-ink">{product.name}</td>
                    <td className="px-4 py-3 text-sm text-ink/70">{product.category}</td>
                    <td className="px-4 py-3 text-sm text-ink">{formatPrice(product.price, 'NPR')}</td>
                    <td className="px-4 py-3 text-sm text-ink/70">{product.stock}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-1 text-xs font-semibold',
                          product.isActive === false
                            ? 'bg-red-50 text-red-700'
                            : product.stock === 0
                              ? 'bg-red-50 text-red-700'
                              : 'bg-emerald-50 text-emerald-700',
                        )}
                      >
                        {product.isActive === false ? 'Inactive' : product.stock === 0 ? 'Out of stock' : 'Active'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formOpen ? (
        <form
          onSubmit={handleSave}
          noValidate
          className="mt-8 rounded-xl border border-line bg-paper p-6 sm:p-8"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl text-ink">
              {editingId ? 'Edit Product' : 'Add Product'}
            </h2>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Close product form"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-ink/5 hover:text-ink"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {formError ? (
            <div ref={formErrorRef}>
              <ErrorMessage className="mt-5" title="Could not save product" message={formError} />
            </div>
          ) : null}

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="admin-name" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                Product name *
              </label>
              <input id="admin-name" type="text" placeholder="e.g. Classic White Cotton Shirt" {...fieldProps('name')} />
              {fieldErrors.name ? <p className="mt-1.5 text-xs text-red-600">{fieldErrors.name}</p> : null}
            </div>

            <div>
              <label htmlFor="admin-category" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                Category *
              </label>
              <select id="admin-category" {...fieldProps('category')}>
                {CATEGORIES.map((category) => (
                  <option key={category.key} value={category.key}>
                    {category.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="admin-subcategory" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                Subcategory
              </label>
              <select id="admin-subcategory" value={form.subcategory} onChange={(event) => setForm((prev) => ({ ...prev, subcategory: event.target.value }))}>
                <option value="">Select…</option>
                {(SUBCATEGORIES[form.category] ?? []).map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
              {fieldErrors.subcategory ? <p className="mt-1.5 text-xs text-red-600">{fieldErrors.subcategory}</p> : null}
            </div>

            <div>
              <label htmlFor="admin-brand" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                Brand
              </label>
              <input id="admin-brand" type="text" placeholder="e.g. Nike" {...fieldProps('brand')} />
              {fieldErrors.brand ? <p className="mt-1.5 text-xs text-red-600">{fieldErrors.brand}</p> : null}
            </div>

            <div>
              <label htmlFor="admin-sku" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                SKU
              </label>
              <input
                id="admin-sku"
                type="text"
                placeholder="e.g. AFS-SHIRT-001 (optional, unique)"
                maxLength={60}
                {...fieldProps('sku')}
              />
              {fieldErrors.sku ? <p className="mt-1.5 text-xs text-red-600">{fieldErrors.sku}</p> : null}
            </div>

            <div>
              <label htmlFor="admin-status" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                Status
              </label>
              <select
                id="admin-status"
                value={form.isActive ? 'true' : 'false'}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, isActive: event.target.value === 'true' }))
                }
              >
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>

            <div>
              <label htmlFor="admin-featured" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                Featured product
              </label>
              <label htmlFor="admin-featured" className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink/70">
                <input
                  id="admin-featured"
                  type="checkbox"
                  checked={Boolean(form.isFeatured)}
                  onChange={(event) => setForm((prev) => ({ ...prev, isFeatured: event.target.checked }))}
                  className="h-4 w-4 rounded border-line accent-bronze"
                />
                Show on homepage
              </label>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="admin-sizes" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                Available sizes (comma separated)
              </label>
              <input id="admin-sizes" type="text" placeholder="S, M, L" {...fieldProps('sizes')} />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="admin-colors" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                Available colors (comma separated)
              </label>
              <input id="admin-colors" type="text" placeholder="Black, White" {...fieldProps('colors')} />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="admin-tags" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink/70">
                Tags (comma separated, max 20)
              </label>
              <input id="admin-tags" type="text" placeholder="Summer, Limited" {...fieldProps('tags')} />
              {fieldErrors.tags ? <p className="mt-1.5 text-xs text-red-600">{fieldErrors.tags}</p> : null}
            </div>

            <div>
              <label htmlFor="admin-badge" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                Badge
              </label>
              <select id="admin-badge" {...fieldProps('badge')}>
                <option value="">None</option>
                <option value="New">New</option>
                <option value="Best Seller">Best Seller</option>
                <option value="Sale">Sale</option>
              </select>
            </div>

            <div>
              <label htmlFor="admin-price" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                Selling / discounted price (NPR) *
              </label>
              <input id="admin-price" type="number" min="0" step="0.01" placeholder="4990" {...fieldProps('price')} />
              {fieldErrors.price ? <p className="mt-1.5 text-xs text-red-600">{fieldErrors.price}</p> : null}
            </div>

            <div>
              <label htmlFor="admin-compare" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                Regular price / compare-at (NPR)
              </label>
              <input id="admin-compare" type="number" min="0" step="0.01" placeholder="6990 (optional)" {...fieldProps('compareAtPrice')} />
              {fieldErrors.compareAtPrice ? <p className="mt-1.5 text-xs text-red-600">{fieldErrors.compareAtPrice}</p> : null}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="admin-stock" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                Stock *
              </label>
              <input id="admin-stock" type="number" min="0" step="1" placeholder="25" {...fieldProps('stock')} />
              {fieldErrors.stock ? <p className="mt-1.5 text-xs text-red-600">{fieldErrors.stock}</p> : null}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="admin-description" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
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
                  'w-full rounded-xl border bg-paper px-3 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:ring-2',
                  fieldErrors.description ? fieldError : fieldIdle,
                )}
              />
              {fieldErrors.description ? <p className="mt-1.5 text-xs text-red-600">{fieldErrors.description}</p> : null}
            </div>

            <div className="sm:col-span-2">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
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
                    'inline-flex cursor-pointer items-center gap-2 rounded-xl bg-ink px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-ink-soft focus-within:outline-none focus-within:ring-2 focus-within:ring-bronze/40 peer-focus-visible:ring-2 peer-focus-visible:ring-bronze/40',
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
              <p className="mt-1.5 text-xs text-muted">
                Select multiple images at once (max {MAX_IMAGES} images). Star an image to choose
                the primary one — previews appear below before you save.
              </p>

              {existingImages.length + files.length > 0 ? (
                <div className="mt-3 space-y-3">
                  {existingImages.length > 0 ? (
                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                          Current images ({existingImages.length})
                        </span>
                        <span className="text-[0.68rem] text-muted">
                          Removals apply when you save
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                        {existingImages.map((url) => {
                          const isPrimary =
                            effectivePrimary?.source === 'existing' &&
                            effectivePrimary.url === url
                          return (
                            <div
                              key={url}
                              className={cn(
                                'group relative overflow-hidden rounded-lg border bg-canvas',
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
                                <span className="absolute left-1 top-1 rounded bg-bronze px-1.5 py-0.5 text-[0.58rem] font-bold uppercase tracking-wide text-white shadow">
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
                                  className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-ink/75 py-1 text-[0.62rem] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                                >
                                  <Star className="h-3 w-3" aria-hidden="true" /> Primary
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => removeExistingImage(url)}
                                aria-label="Remove this existing image"
                                title="Remove image"
                                className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white shadow hover:bg-red-700"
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
                        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                          New images to upload ({imagePreviews.length})
                        </span>
                        {uploadProgress > 0 && uploadProgress < 100 ? (
                          <span className="text-xs text-muted">{uploadProgress}%</span>
                        ) : null}
                      </div>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                        {imagePreviews.map((preview, index) => {
                          const isPrimary =
                            effectivePrimary?.source === 'new' &&
                            effectivePrimary.index === index
                          return (
                            <div
                              key={`${preview.url}-${index}`}
                              className={cn(
                                'group relative overflow-hidden rounded-lg border bg-canvas',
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
                                <span className="absolute left-1 top-1 rounded bg-bronze px-1.5 py-0.5 text-[0.58rem] font-bold uppercase tracking-wide text-white shadow">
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
                                  className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-ink/75 py-1 text-[0.62rem] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                                >
                                  <Star className="h-3 w-3" aria-hidden="true" /> Primary
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => removeNewPreview(index)}
                                aria-label={`Remove new image ${index + 1}`}
                                title="Remove image"
                                className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white shadow hover:bg-red-700"
                              >
                                ×
                              </button>
                            </div>
                          )
                        })}
                      </div>
                      {uploadProgress > 0 && uploadProgress < 100 ? (
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
                          <div
                            className="h-full bg-bronze transition-all duration-300"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="mt-3 rounded-lg border border-dashed border-line bg-canvas/40 px-3 py-4 text-center text-xs text-muted">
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

          <div className="mt-6 flex flex-wrap gap-3">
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

      <div className="mt-8 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <label htmlFor="admin-search" className="sr-only">Search products</label>
          <input
            id="admin-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search inventory by name or SKU…"
            className={cn(fieldBase, 'pl-10 pr-3', fieldIdle)}
          />
        </div>
        <label htmlFor="admin-category-filter" className="sr-only">Filter by category</label>
        <select
          id="admin-category-filter"
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
          className="h-11 rounded-xl border border-line bg-paper px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-bronze/30"
        >
          <option value="all">All categories</option>
          {CATEGORIES.map((category) => (
            <option key={category.key} value={category.key}>
              {category.label}
            </option>
          ))}
        </select>
        <label htmlFor="admin-status-filter" className="sr-only">Filter by status</label>
        <select
          id="admin-status-filter"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="h-11 rounded-xl border border-line bg-paper px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-bronze/30"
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
          <div className="overflow-x-auto rounded-xl border border-line bg-paper">
            <table className="w-full min-w-[880px] text-left">
              <thead>
                <tr className="border-b border-line bg-canvas/60 text-xs uppercase tracking-[0.14em] text-muted">
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Price</th>
                  <th className="px-4 py-3 font-semibold">Stock</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Sold</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredProducts.map((product) => {
                  const productImages = product.images ?? []
                  const atImageLimit = productImages.length >= MAX_IMAGES
                  const addingImages = imageAddBusyId === product.id
                  return (
                    <tr key={product.id} className="align-top hover:bg-ink/[0.02]">
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-3">
                          {product.image ? (
                            <img
                              src={product.image}
                              alt={product.name}
                              className="h-12 w-11 shrink-0 rounded-md object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <span className="flex h-12 w-11 shrink-0 items-center justify-center rounded-md bg-canvas text-[0.6rem] text-muted">
                              No img
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-ink">{product.name}</p>
                            <p className="text-xs text-muted">
                              Added {formatDate(product.createdAt)}
                              {product.sku ? ` · SKU ${product.sku}` : ''}
                            </p>
                            {productImages.length > 1 ? (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {productImages.map((src, index) => {
                                  const isPrimary = product.primaryImage === src
                                  const busyKey = `${product.id}:${src}`
                                  return (
                                    <span
                                      key={`${src}-${index}`}
                                      className={cn(
                                        'group relative inline-flex h-8 w-8 overflow-hidden rounded-md border',
                                        isPrimary ? 'border-bronze ring-1 ring-bronze/40' : 'border-line',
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
                                          onClick={() => handleSetPrimaryProductImage(product, src)}
                                          disabled={imageBusyId !== null && imageBusyId === busyKey}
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
                                        className="absolute right-0 top-0 z-10 flex h-4 w-4 items-center justify-center bg-red-600 text-[0.65rem] font-bold text-white hover:bg-red-700 disabled:opacity-50"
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
                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                              {!atImageLimit ? (
                                <label
                                  className={cn(
                                    'inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-paper px-2 py-1 text-xs font-medium text-ink/70 transition-colors hover:bg-ink/5',
                                    addingImages && 'pointer-events-none opacity-60',
                                  )}
                                  title="Add more images to this product"
                                >
                                  {addingImages ? (
                                    <>
                                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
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
                                    onChange={(event) => handleAddProductImages(product, event)}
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
                      <td className="px-4 py-3 text-sm text-ink/70">{product.category}</td>
                      <td className="px-4 py-3 text-sm text-ink">
                        {formatPrice(product.price, 'NPR')}
                        {product.compareAtPrice ? (
                          <span className="ml-1.5 block text-xs text-muted line-through sm:inline">
                            {formatPrice(product.compareAtPrice, 'NPR')}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold',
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
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold',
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
                      <td className="px-4 py-3 text-sm text-ink/70">{product.soldCount}</td>
                      <td className="px-4 py-3">
                        {confirmDeleteId === product.id ? (
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <span className="text-xs text-red-700">Delete this product?</span>
                            <Button
                              size="sm"
                              variant="bronze"
                              onClick={() => handleDelete(product)}
                              disabled={deletingId === product.id}
                            >
                              {deletingId === product.id ? 'Deleting…' : 'Confirm'}
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setConfirmDeleteId(null)}>
                              No
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-0.5">
                            {stockEditId === product.id ? (
                              <span className="flex items-center gap-2">
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={stockEditValue}
                                  onChange={(event) => setStockEditValue(event.target.value)}
                                  aria-label={`Update stock for ${product.name}`}
                                  className="h-8 w-20 rounded-lg border border-line bg-paper px-2 text-sm"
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
                                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink/70 hover:bg-ink/5 hover:text-ink"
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
                                'inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-ink/5',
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
                              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink/70 hover:bg-ink/5 hover:text-ink"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(product.id)}
                              aria-label={`Delete ${product.name}`}
                              title="Delete product"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-red-50 hover:text-red-600"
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
        )}
      </div>

      <div className="mt-14">
        <SectionHeading
          eyebrow="Fulfilment"
          title="Order Management"
          description="View all customer orders, search by order ID or customer, filter by status, and update delivery progress."
        />

        {orderError ? (
          <div className="mt-6">
            <ErrorMessage title="Order update failed" message={orderError} />
          </div>
        ) : null}

        <div className="mt-8">
          {loading ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner showLabel label="Loading orders…" />
            </div>
          ) : orders.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="No orders yet"
              description="Orders placed by customers will appear here."
            />
          ) : (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full sm:max-w-sm">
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
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="admin-order-status-filter"
                    className="text-xs font-semibold uppercase tracking-[0.14em] text-muted"
                  >
                    Status
                  </label>
                  <select
                    id="admin-order-status-filter"
                    value={orderStatusFilter}
                    onChange={(event) => setOrderStatusFilter(event.target.value)}
                    className="h-11 rounded-xl border border-line bg-paper px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-bronze/30"
                  >
                    <option value="all">All statuses</option>
                    {ORDER_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {statusLabel(status)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="mt-4 text-xs text-muted">
                Showing {filteredOrders.length} of {orders.length}{' '}
                {orders.length === 1 ? 'order' : 'orders'}
              </p>

              {filteredOrders.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    icon={Search}
                    title="No matching orders"
                    description="No orders match your search or status filter. Try a different query."
                    action={
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setOrderSearch('')
                          setOrderStatusFilter('all')
                        }}
                      >
                        Clear filters
                      </Button>
                    }
                  />
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-paper">
                  <table className="w-full min-w-[940px] text-left">
                    <thead>
                      <tr className="border-b border-line bg-canvas/60 text-xs uppercase tracking-[0.14em] text-muted">
                        <th className="px-4 py-3 font-semibold">Order</th>
                        <th className="px-4 py-3 font-semibold">Customer</th>
                        <th className="px-4 py-3 font-semibold">Items</th>
                        <th className="px-4 py-3 font-semibold">Total</th>
                        <th className="px-4 py-3 font-semibold">Payment</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filteredOrders.map((order) => {
                        const busy = updatingOrderId === order._id
                        const nextStatuses = getNextOrderStatuses(order.status)
                        const terminal = nextStatuses.length === 0
                        return (
                          <tr key={order._id} className="align-top hover:bg-ink/[0.02]">
                            <td className="px-4 py-3 text-sm text-ink">
                              #{shortOrderId(order._id)}
                              <span className="block text-xs text-muted">
                                {formatDate(order.createdAt)}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm text-ink/70">
                              {order.user?.name ?? order.shippingAddress?.name ?? '—'}
                              <span className="block text-xs text-muted">
                                {order.user?.email ?? order.shippingAddress?.email ?? ''}
                              </span>
                              <span className="block text-xs text-muted">
                                {order.shippingAddress
                                  ? `${[
                                      order.shippingAddress.address,
                                      order.shippingAddress.city,
                                      order.shippingAddress.country,
                                    ]
                                      .filter(Boolean)
                                      .join(', ')}${
                                      order.shippingAddress.phone
                                        ? ` · ${order.shippingAddress.phone}`
                                        : ''
                                    }`
                                  : ''}
                              </span>
                            </td>
                            <td className="max-w-[220px] px-4 py-3 text-sm text-ink/70">
                              {(order.items ?? [])
                                .map((item) => `${item.name} ×${item.quantity}`)
                                .join(', ')}
                            </td>
                            <td className="px-4 py-3 text-sm font-medium text-ink">
                              {formatPrice(order.total, 'NPR')}
                            </td>
                            <td className="px-4 py-3 text-xs text-ink/70">
                              COD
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
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  'mb-1.5 inline-flex rounded-full px-2.5 py-0.5 text-[0.62rem] font-semibold uppercase tracking-wider',
                                  STATUS_STYLES[order.status] ?? STATUS_STYLES.pending,
                                )}
                              >
                                {statusLabel(order.status)}
                              </span>
                              <label className="sr-only" htmlFor={`status-${order._id}`}>
                                Status for order {shortOrderId(order._id)}
                              </label>
                              <select
                                id={`status-${order._id}`}
                                value={order.status}
                                onChange={(event) => requestOrderStatus(order, event.target.value)}
                                disabled={busy || terminal}
                                title={
                                  order.status === 'cancelled'
                                    ? 'Cancelled orders cannot be reopened.'
                                    : order.status === 'delivered'
                                      ? 'Delivered orders are final.'
                                      : 'Update order status'
                                }
                                className="block h-9 rounded-lg border border-line bg-paper px-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-bronze/30 disabled:opacity-60"
                              >
                                {[order.status, ...nextStatuses].map((status) => (
                                  <option key={status} value={status}>
                                    {statusLabel(status)}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-4 py-3">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => setViewOrder(order)}
                                aria-label={`View order ${shortOrderId(order._id)}`}
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" /> View
                              </Button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {viewOrder ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/45 p-4 py-10 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-modal-title"
        >
          <div className="relative w-full max-w-2xl rounded-2xl border border-line bg-paper p-6 shadow-2xl sm:p-8">
            <button
              type="button"
              onClick={() => setViewOrder(null)}
              aria-label="Close order details"
              className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="flex flex-wrap items-start justify-between gap-3 pr-10">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-bronze-dark">
                  Order details
                </p>
                <h2 id="order-modal-title" className="mt-1 font-display text-2xl text-ink">
                  Order #{shortOrderId(viewOrder._id)}
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Placed {formatOrderDateTime(viewOrder.createdAt)}
                </p>
                <p className="mt-0.5 font-mono text-[0.68rem] text-muted/80">{viewOrder._id}</p>
              </div>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-wider',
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

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-canvas/50 p-4 text-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                  Customer
                </p>
                <p className="mt-2 font-medium text-ink">
                  {viewOrder.user?.name ?? viewOrder.shippingAddress?.name ?? '—'}
                </p>
                <p className="text-xs text-muted">
                  {viewOrder.user?.email ?? viewOrder.shippingAddress?.email ?? ''}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  {viewOrder.shippingAddress?.phone ?? ''}
                  {viewOrder.shippingAddress ? (
                    <span className="block">
                      {[
                        viewOrder.shippingAddress.address,
                        viewOrder.shippingAddress.city,
                        viewOrder.shippingAddress.country,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  ) : null}
                </p>
                {viewOrder.shippingAddress?.instructions ? (
                  <p className="mt-2 rounded-lg bg-paper px-3 py-2 text-xs leading-relaxed text-ink/75">
                    <span className="block font-semibold text-ink/70">Delivery instructions</span>
                    {viewOrder.shippingAddress.instructions}
                  </p>
                ) : null}
              </div>

              <div className="rounded-xl border border-line bg-canvas/50 p-4 text-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                  Payment &amp; status
                </p>
                <p className="mt-2 font-medium text-ink">Cash on Delivery (COD)</p>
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
                  htmlFor="order-modal-status"
                  className="mt-4 block text-xs font-semibold uppercase tracking-[0.14em] text-muted"
                >
                  Update status
                </label>
                <select
                  id="order-modal-status"
                  value={viewOrder.status}
                  onChange={(event) => requestOrderStatus(viewOrder, event.target.value)}
                  disabled={updatingOrderId === viewOrder._id || viewOrderTerminal}
                  title={
                    viewOrder.status === 'cancelled'
                      ? 'Cancelled orders cannot be reopened.'
                      : viewOrder.status === 'delivered'
                        ? 'Delivered orders are final.'
                        : 'Update order status'
                  }
                  className="mt-1.5 h-10 w-full rounded-lg border border-line bg-paper px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-bronze/30 disabled:opacity-60"
                >
                  {[viewOrder.status, ...viewOrderNextStatuses].map((status) => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </select>
                {updatingOrderId === viewOrder._id ? (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Updating
                    status…
                  </p>
                ) : viewOrder.status === 'cancelled' ? (
                  <p className="mt-2 text-xs text-muted">Cancelled orders cannot be reopened.</p>
                ) : viewOrder.status === 'delivered' ? (
                  <p className="mt-2 text-xs text-muted">Delivered orders are final and cannot be changed.</p>
                ) : null}
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-line">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas/60 text-xs uppercase tracking-[0.14em] text-muted">
                    <th className="px-4 py-2.5 font-semibold">Product</th>
                    <th className="px-4 py-2.5 font-semibold">Qty</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Line total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(viewOrder.items ?? []).map((item, index) => (
                    <tr key={`${item.product}-${index}`}>
                      <td className="px-4 py-3">
                        <span className="block font-medium text-ink">{item.name}</span>
                        <span className="text-xs text-muted">
                          {formatPrice(item.price, 'NPR')} each
                        </span>
                      </td>
                      <td className="px-4 py-3 text-ink/70">{item.quantity}</td>
                      <td className="px-4 py-3 text-right font-medium text-ink">
                        {formatPrice(item.price * item.quantity, 'NPR')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <dl className="space-y-2 border-t border-line p-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="font-medium text-ink">{formatPrice(viewOrder.subtotal, 'NPR')}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Delivery</dt>
                  <dd className="font-medium text-ink">
                    {Number(viewOrder.shippingFee) === 0
                      ? 'Free'
                      : formatPrice(viewOrder.shippingFee, 'NPR')}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-line pt-2 text-base">
                  <dt className="font-semibold text-ink">Total</dt>
                  <dd className="font-semibold text-ink">{formatPrice(viewOrder.total, 'NPR')}</dd>
                </div>
              </dl>
            </div>

            <div className="mt-6 flex justify-end">
              <Button type="button" variant="secondary" onClick={() => setViewOrder(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {pendingStatus ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="order-confirm-title"
          aria-describedby="order-confirm-description"
        >
          <div className="w-full max-w-md rounded-2xl border border-line bg-paper p-6 shadow-2xl sm:p-7">
            <h2 id="order-confirm-title" className="font-display text-xl text-ink">
              Change order status?
            </h2>
            <p id="order-confirm-description" className="mt-2 text-sm leading-relaxed text-ink/75">
              {pendingStatus.status === 'cancelled'
                ? `Cancel order #${shortOrderId(pendingStatus.order._id)}? Its items will be returned to stock${
                    pendingStatus.order.paymentStatus === 'paid'
                      ? ' and the payment marked as refunded'
                      : ''
                  }. This cannot be undone.`
                : pendingStatus.status === 'delivered'
                  ? `Mark order #${shortOrderId(pendingStatus.order._id)} as delivered? For Cash on Delivery, payment will be recorded as paid.`
                  : `Mark order #${shortOrderId(pendingStatus.order._id)} as shipped? The customer will see the updated delivery progress.`}
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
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
                onClick={() => applyOrderStatus(pendingStatus.order, pendingStatus.status)}
                disabled={updatingOrderId === pendingStatus.order._id}
              >
                {updatingOrderId === pendingStatus.order._id ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Updating…
                  </>
                ) : (
                  `Confirm ${statusLabel(pendingStatus.status)}`
                )}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </Container>
  )
}

package fr.estrasse.scancam

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.util.AttributeSet
import android.widget.FrameLayout

/**
 * Hosts the page inside the system bar insets and paints those bands with the
 * page's own colours: the top bar behind the status bar, the mobile
 * navigation bar behind Android's navigation area.
 */
class InsetFrame @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : FrameLayout(context, attrs) {

    private val paint = Paint()
    private var pageColor = HostProtocol.DEFAULT_BACKGROUND
    private var topColor = HostProtocol.DEFAULT_BACKGROUND
    private var bottomColor = HostProtocol.DEFAULT_BACKGROUND

    init {
        setWillNotDraw(false)
    }

    fun setColors(page: Int, top: Int, bottom: Int) {
        if (page == pageColor && top == topColor && bottom == bottomColor) return
        pageColor = page
        topColor = top
        bottomColor = bottom
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        canvas.drawColor(pageColor)
        val right = width.toFloat()
        if (paddingTop > 0) {
            paint.color = topColor
            canvas.drawRect(0f, 0f, right, paddingTop.toFloat(), paint)
        }
        if (paddingBottom > 0) {
            paint.color = bottomColor
            canvas.drawRect(0f, (height - paddingBottom).toFloat(), right, height.toFloat(), paint)
        }
    }
}

package com.exponea.widget

import android.content.Context
import android.view.View.MeasureSpec
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.LinearLayout
import androidx.test.core.app.ApplicationProvider
import com.exponea.sdk.Exponea
import com.exponea.sdk.view.InAppContentBlockPlaceholderView
import io.mockk.CapturingSlot
import io.mockk.every
import io.mockk.mockk
import io.mockk.mockkObject
import io.mockk.slot
import io.mockk.unmockkAll
import io.mockk.verify
import org.hamcrest.CoreMatchers.equalTo
import org.hamcrest.MatcherAssert.assertThat
import org.junit.After
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
internal class InAppContentBlocksPlaceholderSizeTest {

    private class NativeView(
        val view: InAppContentBlockPlaceholderView,
        private val contentReadyListener: CapturingSlot<(Boolean) -> Unit>,
        private val heightUpdateListener: CapturingSlot<(Int) -> Unit>
    ) {
        fun layOutWith(height: Int) {
            every { view.height } returns height
        }

        fun contentReady(contentLoaded: Boolean) {
            assertThat("Content-ready listener is registered", contentReadyListener.isCaptured, equalTo(true))
            contentReadyListener.captured.invoke(contentLoaded)
        }

        fun heightUpdate(height: Int) {
            assertThat("Height update listener is registered", heightUpdateListener.isCaptured, equalTo(true))
            layOutWith(height)
            heightUpdateListener.captured.invoke(height)
        }
    }

    private lateinit var container: InAppContentBlocksPlaceholder
    private val reportedSizes = mutableListOf<Pair<Int, Int>>()

    @Before
    fun before() {
        mockkObject(Exponea)
        container = InAppContentBlocksPlaceholder(ApplicationProvider.getApplicationContext<Context>())
        container.setOnDimensChangedListener { width, height -> reportedSizes.add(width to height) }
    }

    @After
    fun after() {
        reportedSizes.clear()
        unmockkAll()
    }

    @Test
    fun `reports the height that the view gets after content-ready`() {
        val native = showPlaceholder("example_top")

        // content-ready is not tied to the layout pass and can arrive before it
        native.layOutWith(height = 0)
        native.contentReady(true)
        native.heightUpdate(236)

        assertThat(reportedSizes, equalTo(listOf(1080 to 0, 1080 to 236)))
    }

    @Test
    fun `reports every change of the height`() {
        val native = showPlaceholder("example_top")

        native.layOutWith(height = 236)
        native.contentReady(true)
        native.heightUpdate(300)
        native.heightUpdate(180)

        assertThat(reportedSizes, equalTo(listOf(1080 to 236, 1080 to 300, 1080 to 180)))
    }

    @Test
    fun `does not report the same size again`() {
        val native = showPlaceholder("example_top")

        native.heightUpdate(236)
        native.contentReady(true)
        native.heightUpdate(236)

        assertThat(reportedSizes, equalTo(listOf(1080 to 236)))
    }

    @Test
    fun `reports zero height when the content is gone`() {
        val native = showPlaceholder("example_top")

        native.layOutWith(height = 236)
        native.contentReady(true)
        // the native view hides itself and keeps the height of its last layout
        native.contentReady(false)

        assertThat(reportedSizes, equalTo(listOf(1080 to 236, 1080 to 0)))
    }

    @Test
    fun `reports the height again when content returns after it was gone`() {
        val native = showPlaceholder("example_top")

        native.layOutWith(height = 236)
        native.contentReady(true)
        native.contentReady(false)
        native.contentReady(true)

        assertThat(reportedSizes, equalTo(listOf(1080 to 236, 1080 to 0, 1080 to 236)))
    }

    @Test
    fun `a new placeholder reports its size even when it equals the previous one`() {
        val first = showPlaceholder("example_top")
        first.layOutWith(height = 236)
        first.contentReady(true)

        val second = showPlaceholder("example_list")
        second.layOutWith(height = 236)
        second.contentReady(true)

        assertThat(reportedSizes, equalTo(listOf(1080 to 236, 1080 to 236)))
    }

    @Test
    fun `measures the native view without a height limit`() {
        val native = showPlaceholder("example_top")

        // React Native lays the view out with the height that JS applied last
        container.measure(
            MeasureSpec.makeMeasureSpec(1080, MeasureSpec.EXACTLY),
            MeasureSpec.makeMeasureSpec(100, MeasureSpec.EXACTLY)
        )

        verify(exactly = 1) { native.view.measure(any(), any()) }
        verify {
            native.view.measure(any(), match { MeasureSpec.getMode(it) == MeasureSpec.UNSPECIFIED })
        }
        assertThat(container.measuredHeight, equalTo(100))
    }

    private fun showPlaceholder(placeholderId: String): NativeView {
        val view = mockk<InAppContentBlockPlaceholderView>(relaxed = true)
        val contentReadyListener = slot<(Boolean) -> Unit>()
        val heightUpdateListener = slot<(Int) -> Unit>()
        every { view.parent } returns null
        every { view.animation } returns null
        every { view.layoutParams } returns LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT)
        every { view.width } returns 1080
        every { view.setOnContentReadyListener(capture(contentReadyListener)) } returns Unit
        every { view.setOnHeightUpdateListener(capture(heightUpdateListener)) } returns Unit
        every { Exponea.getInAppContentBlocksPlaceholder(placeholderId, any(), any()) } returns view
        container.setPlaceholderId(placeholderId)
        return NativeView(view, contentReadyListener, heightUpdateListener)
    }
}

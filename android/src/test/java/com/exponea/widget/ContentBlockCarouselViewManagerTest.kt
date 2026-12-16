package com.exponea.widget

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.exponea.sdk.Exponea
import com.exponea.widget.carousel.ContentBlockCarouselViewProxy
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.viewmanagers.ContentBlockCarouselViewManagerDelegate
import io.mockk.every
import io.mockk.mockkObject
import io.mockk.unmockkAll
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
internal class ContentBlockCarouselViewManagerTest {

    private lateinit var manager: ContentBlockCarouselViewManager
    private lateinit var delegate: ViewManagerDelegate<ContentBlockCarouselViewProxy>
    private lateinit var view: ContentBlockCarouselViewProxy

    // scrollDelay of each carousel the wrapper requested from the native SDK, oldest first;
    // null leaves the delay to the native default
    private val requestedScrollDelays = mutableListOf<Int?>()

    @Before
    fun before() {
        mockkObject(Exponea)
        every { Exponea.getInAppContentBlocksCarousel(any(), any(), any(), any()) } answers {
            requestedScrollDelays.add(args[3] as Int?)
            null
        }
        manager = ContentBlockCarouselViewManager()
        delegate = ContentBlockCarouselViewManagerDelegate(manager)
        view = ContentBlockCarouselViewProxy(ApplicationProvider.getApplicationContext<Context>())
        setProp("placeholderId", "example_carousel")
    }

    @After
    fun after() {
        unmockkAll()
    }

    @Test
    fun `carousel without scrollDelay keeps the native default`() {
        assertEquals(listOf<Int?>(null), requestedScrollDelays)
    }

    @Test
    fun `scrollDelay 0 reaches the native SDK`() {
        setProp("scrollDelay", 0.0)

        assertEquals(0, requestedScrollDelays.last())
    }

    @Test
    fun `positive scrollDelay reaches the native SDK`() {
        setProp("scrollDelay", 5.0)

        assertEquals(5, requestedScrollDelays.last())
    }

    @Test
    fun `removing scrollDelay restores the native default`() {
        setProp("scrollDelay", 5.0)

        // React sends null for a prop that was removed
        setProp("scrollDelay", null)

        assertEquals(listOf(null, 5, null), requestedScrollDelays)
    }

    @Test
    fun `negative scrollDelay keeps the native default`() {
        manager.setScrollDelay(view, -1)

        assertEquals(listOf<Int?>(null, null), requestedScrollDelays)
    }

    // Applies a prop the way React Native does: through the generated delegate,
    // which replaces null with the default declared in the component spec.
    private fun setProp(name: String, value: Any?) {
        delegate.setProperty(view, name, value)
    }
}

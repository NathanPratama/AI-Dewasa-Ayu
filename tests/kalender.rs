use laravel::testing::prelude::*;

#[laravel::test]
async fn the_calendar_page_renders(app: Application) {
    app.get("/")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Kalender/Index");
}

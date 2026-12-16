use laravel::prelude::*;

use crate::http::handlers::kalender;

pub fn routes(route: &mut Router) {
    route.get("/", kalender::index);

    route.fallback(async || laravel::abort(404));
}
